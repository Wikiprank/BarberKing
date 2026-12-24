<?php
/**
 * ============================================================
 *  BARBERKING — API REST EN PHP CONECTADA A CLOUDFLARE D1
 * ============================================================
 *  Funciona con Apache (.htaccess -> /api/...) y con PHP built-in
 *  server (/api/index.php?route=...).
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../config/d1.php';

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, x-admin-pin');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function bk_json(array $data, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function bk_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function bk_digits(string $str): string
{
    return preg_replace('/\D+/', '', $str) ?? '';
}

function bk_time_to_min(string $hhmm): int
{
    [$h, $m] = array_map('intval', explode(':', $hhmm) + [0, 0]);
    return ($h * 60) + $m;
}

function bk_require_admin(): void
{
    $expected = bk_env('ADMIN_PIN', 'barberking2026');
    $provided = $_SERVER['HTTP_X_ADMIN_PIN'] ?? '';
    if (!hash_equals($expected, $provided)) {
        bk_json(['error' => 'PIN de administrador inválido'], 401);
    }
}

function bk_map_booking(array $row): array
{
    $notifs = json_decode((string) ($row['notifications_json'] ?? '{}'), true);
    if (!is_array($notifs)) {
        $notifs = [];
    }
    return [
        'id'            => (string) ($row['id'] ?? ''),
        'code'          => (string) ($row['code'] ?? ''),
        'serviceId'     => (string) ($row['service_id'] ?? ''),
        'serviceName'   => (string) ($row['service_name'] ?? ''),
        'duration'      => (int) ($row['duration'] ?? 45),
        'price'         => (float) ($row['price'] ?? 0),
        'barberId'      => (string) ($row['barber_id'] ?? ''),
        'barberName'    => (string) ($row['barber_name'] ?? ''),
        'date'          => (string) ($row['booking_date'] ?? ''),
        'time'          => (string) ($row['booking_time'] ?? ''),
        'clientName'    => (string) ($row['client_name'] ?? ''),
        'clientPhone'   => (string) ($row['client_phone'] ?? ''),
        'clientEmail'   => (string) ($row['client_email'] ?? ''),
        'notes'         => (string) ($row['notes'] ?? ''),
        'status'        => (string) ($row['status'] ?? 'confirmada'),
        'notifications' => $notifs,
        'createdAt'     => (string) ($row['created_at'] ?? ''),
        'updatedAt'     => (string) ($row['updated_at'] ?? ''),
    ];
}

// Determina la ruta desde ?route=... o REQUEST_URI
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$route = trim((string) ($_GET['route'] ?? ''), '/');
if ($route === '') {
    $uriPath = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $route = trim((string) preg_replace('#^.*/api(?:/index\.php)?/?#', '', $uriPath), '/');
}

$d1 = new BarberKingD1();

// Si D1 no está configurado todavía, devolver 503 para que el frontend haga fallback limpio a navegador
if (!$d1->isConfigured()) {
    bk_json([
        'ok'       => false,
        'error'    => 'Cloudflare D1 aún no está configurado en .env',
        'database' => 'unconfigured',
    ], 503);
}

try {
    // GET health
    if ($method === 'GET' && ($route === '' || $route === 'health')) {
        $d1->first('SELECT 1 AS ok');
        bk_json([
            'ok'       => true,
            'brand'    => bk_env('BRAND_NAME', 'BarberKing'),
            'database' => 'cloudflare-d1',
            'runtime'  => 'php',
        ]);
    }

    // GET catalog
    if ($method === 'GET' && $route === 'catalog') {
        $services = $d1->query('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC');
        $barbers  = $d1->query('SELECT * FROM barbers WHERE is_active = 1 ORDER BY sort_order ASC');
        $settingsRows = $d1->query('SELECT key, value FROM settings');
        $settings = [];
        foreach ($settingsRows as $r) {
            $settings[(string) $r['key']] = (string) $r['value'];
        }
        foreach ($barbers as &$b) {
            $b['specialties'] = json_decode((string) ($b['specialties_json'] ?? '[]'), true) ?: [];
        }
        unset($b);
        bk_json(['settings' => $settings, 'services' => $services, 'barbers' => $barbers]);
    }

    // GET availability
    if ($method === 'GET' && $route === 'availability') {
        $date = trim((string) ($_GET['date'] ?? ''));
        $rows = $date !== ''
            ? $d1->query("SELECT booking_date, booking_time, duration, barber_id, status FROM bookings WHERE status != 'cancelada' AND booking_date = ?", [$date])
            : $d1->query("SELECT booking_date, booking_time, duration, barber_id, status FROM bookings WHERE status != 'cancelada'");

        $busySlots = array_map(static fn (array $r): array => [
            'date'     => (string) $r['booking_date'],
            'time'     => (string) $r['booking_time'],
            'duration' => (int) $r['duration'],
            'barberId' => (string) $r['barber_id'],
            'status'   => (string) $r['status'],
        ], $rows);

        bk_json(['busySlots' => $busySlots]);
    }

    // POST bookings
    if ($method === 'POST' && $route === 'bookings') {
        $p = bk_body();
        foreach (['date', 'time', 'clientName', 'clientPhone', 'clientEmail', 'barberId'] as $reqField) {
            if (empty($p[$reqField])) {
                bk_json(['error' => 'Faltan campos obligatorios de la reserva.'], 400);
            }
        }

        $date     = trim((string) $p['date']);
        $time     = trim((string) $p['time']);
        $barberId = trim((string) $p['barberId']);
        $duration = max(15, (int) ($p['duration'] ?? 45));
        $start    = bk_time_to_min($time);
        $end      = $start + $duration;

        $existing = $d1->query(
            "SELECT booking_time, duration FROM bookings WHERE booking_date = ? AND barber_id = ? AND status != 'cancelada'",
            [$date, $barberId]
        );
        foreach ($existing as $row) {
            $bs = bk_time_to_min((string) $row['booking_time']);
            $be = $bs + (int) ($row['duration'] ?? 45);
            if ($start < $be && $end > $bs) {
                bk_json(['error' => 'Ese horario acaba de ser reservado. Por favor elige otro.'], 409);
            }
        }

        $id          = (string) ($p['id'] ?? (time() . '-' . bin2hex(random_bytes(3))));
        $code        = (string) ($p['code'] ?? ('BK-' . strtoupper(substr(bin2hex(random_bytes(2)), 0, 4))));
        $clientPhone = bk_digits((string) $p['clientPhone']);
        $price       = (float) ($p['price'] ?? 0);

        $notifications = [
            'whatsappOwner'  => ['status' => 'ready', 'detail' => 'Listo para enviar al dueño'],
            'whatsappClient' => ['status' => 'ready', 'detail' => 'Pase listo para enviar al cliente'],
            'emailOwner'     => ['status' => 'ready', 'detail' => 'Guardado en Cloudflare D1'],
            'emailClient'    => ['status' => 'ready', 'detail' => 'Guardado en Cloudflare D1'],
        ];

        $d1->query(
            "INSERT INTO bookings
              (id, code, service_id, service_name, duration, price, barber_id, barber_name,
               booking_date, booking_time, client_name, client_phone, client_email, notes, status, notifications_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmada', ?)",
            [
                $id,
                $code,
                (string) ($p['serviceId'] ?? 'custom'),
                (string) ($p['serviceName'] ?? 'Servicio'),
                $duration,
                $price,
                $barberId,
                (string) ($p['barberName'] ?? 'Especialista'),
                $date,
                $time,
                trim((string) $p['clientName']),
                $clientPhone,
                trim((string) $p['clientEmail']),
                trim((string) ($p['notes'] ?? '')),
                json_encode($notifications, JSON_UNESCAPED_UNICODE),
            ]
        );

        $row = $d1->first('SELECT * FROM bookings WHERE id = ?', [$id]);
        $booking = $row ? bk_map_booking($row) : [];

        $ownerWa = bk_digits(bk_env('OWNER_WHATSAPP', '18095550199'));
        $brand   = bk_env('BRAND_NAME', 'BarberKing');
        $curr    = bk_env('CURRENCY', '$');
        $ownerMsg = "*NUEVA CITA — " . strtoupper($brand) . "*\nCódigo: *{$code}*\nCliente: *{$booking['clientName']}*\nWhatsApp: +{$clientPhone}\nServicio: *{$booking['serviceName']}*\nFecha: *{$date}* · Hora: *{$time}*\nTotal: *{$curr}{$price}*";
        $clientMsg = "*Tu cita está confirmada en {$brand}*\nCódigo: *{$code}*\nServicio: *{$booking['serviceName']}*\nMaestro: {$booking['barberName']}\nFecha: *{$date}* · Hora: *{$time}*\nTotal: *{$curr}{$price}*";

        bk_json([
            'booking' => $booking,
            'whatsappLinks' => [
                'owner'  => 'https://wa.me/' . $ownerWa . '?text=' . rawurlencode($ownerMsg),
                'client' => 'https://wa.me/' . $clientPhone . '?text=' . rawurlencode($clientMsg),
            ],
        ], 201);
    }

    // GET bookings (Admin)
    if ($method === 'GET' && $route === 'bookings') {
        bk_require_admin();
        $rows = $d1->query('SELECT * FROM bookings ORDER BY created_at DESC');
        bk_json(['bookings' => array_map('bk_map_booking', $rows)]);
    }

    // PATCH / DELETE bookings/{id} (Admin)
    if (preg_match('#^bookings/([^/]+)$#', $route, $m)) {
        bk_require_admin();
        $id = urldecode($m[1]);

        if ($method === 'PATCH') {
            $body = bk_body();
            $status = (string) ($body['status'] ?? '');
            if (!in_array($status, ['confirmada', 'completada', 'cancelada'], true)) {
                bk_json(['error' => 'Estado inválido'], 400);
            }
            $d1->query("UPDATE bookings SET status = ?, updated_at = datetime('now') WHERE id = ?", [$status, $id]);
            $row = $d1->first('SELECT * FROM bookings WHERE id = ?', [$id]);
            if (!$row) {
                bk_json(['error' => 'Cita no encontrada'], 404);
            }
            bk_json(['booking' => bk_map_booking($row)]);
        }

        if ($method === 'DELETE') {
            $d1->query('DELETE FROM bookings WHERE id = ?', [$id]);
            bk_json(['ok' => true]);
        }
    }

    // GET / PUT settings (Admin)
    if ($route === 'settings') {
        bk_require_admin();
        if ($method === 'GET') {
            $rows = $d1->query('SELECT key, value FROM settings');
            $settings = [];
            foreach ($rows as $r) {
                $settings[(string) $r['key']] = (string) $r['value'];
            }
            bk_json(['settings' => $settings]);
        }
        if ($method === 'PUT') {
            $body = bk_body();
            foreach ($body as $k => $v) {
                $val = is_string($v) ? $v : (string) json_encode($v, JSON_UNESCAPED_UNICODE);
                $d1->query(
                    "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
                     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')",
                    [(string) $k, $val]
                );
            }
            bk_json(['ok' => true]);
        }
    }

    // POST test-notifications (Admin)
    if ($method === 'POST' && $route === 'test-notifications') {
        bk_require_admin();
        $d1->first('SELECT 1 AS ok');
        bk_json(['message' => 'Conexión PHP ↔ Cloudflare D1 verificada correctamente.']);
    }

    bk_json(['error' => 'Ruta no encontrada'], 404);
} catch (Throwable $e) {
    bk_json(['error' => $e->getMessage()], 500);
}
