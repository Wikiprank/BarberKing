<?php
/**
 * Rutas de reservas:
 *   POST   /api/bookings
 *   GET    /api/bookings           (admin)
 *   PATCH  /api/bookings/{id}      (admin)
 *   DELETE /api/bookings/{id}      (admin)
 */
declare(strict_types=1);

if (!function_exists('bk_route_create_booking')) {
    function bk_route_create_booking(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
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

        // Comprobar solapamientos del barbero en la misma fecha.
        $existing = $d1->query(
            "SELECT booking_time, duration FROM bookings WHERE booking_date = ? AND barber_id = ? AND status != 'cancelada'",
            [$date, $barberId]
        );
        foreach ($existing as $row) {
            $busyStart = bk_time_to_min((string) $row['booking_time']);
            $busyEnd   = $busyStart + (int) ($row['duration'] ?? 45);
            if ($start < $busyEnd && $end > $busyStart) {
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
        $address = trim((string) bk_env('SHOP_ADDRESS', 'Urbanización La Carucieña, Av. 2, Sector 2, esquina Calle 7'));
        $city    = trim((string) bk_env('SHOP_CITY', 'Barquisimeto'));
        $fullAddress = implode(', ', array_filter([$address, $city]));
        $mapLat  = trim((string) bk_env('MAP_LAT', '10.033776'));
        $mapLng  = trim((string) bk_env('MAP_LNG', '-69.360216'));
        $mapUrl  = (is_numeric($mapLat) && is_numeric($mapLng))
            ? 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode($mapLat . ',' . $mapLng)
            : ($fullAddress !== '' ? 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode($fullAddress) : '');
        $notes   = trim((string) ($booking['notes'] ?? ''));

        $brandLine = '*' . strtoupper($brand) . ' · ESCOBAR*';
        $ownerMsg = "💈 {$brandLine}\n"
            . "🔔 *NUEVA CITA AGENDADA*\n\n"
            . "🎟️ Código: *{$code}*\n"
            . "👤 Cliente: *{$booking['clientName']}*\n"
            . "📱 WhatsApp: +{$clientPhone}\n"
            . "✉️ Correo: {$booking['clientEmail']}\n\n"
            . "✂️ Servicio: *{$booking['serviceName']}* ({$booking['duration']} min)\n"
            . "💈 Maestro: {$booking['barberName']}\n"
            . "📅 Fecha: *{$date}*\n"
            . "⏰ Hora: *{$time}*\n"
            . "💰 Total: *{$curr}{$price}*";

        $clientMsg = "💈 {$brandLine}\n"
            . "✅ *¡Tu cita está confirmada!*\n\n"
            . "Hola *{$booking['clientName']}*, este es tu pase VIP:\n\n"
            . "🎟️ Código: *{$code}*\n"
            . "✂️ Servicio: *{$booking['serviceName']}* ({$booking['duration']} min)\n"
            . "💈 Maestro: {$booking['barberName']}\n"
            . "📅 Fecha: *{$date}*\n"
            . "⏰ Hora: *{$time}*\n"
            . "💰 Total: *{$curr}{$price}*\n"
            . ($fullAddress !== '' ? "📍 Dirección: {$fullAddress}\n" : '')
            . ($mapUrl !== '' ? "🗺️ Cómo llegar: {$mapUrl}\n" : '')
            . ($notes !== '' ? "📝 Notas: {$notes}\n" : '')
            . "\nMuestra tu código al llegar. ¡Te esperamos!";

        bk_json([
            'booking' => $booking,
            'whatsappLinks' => [
                'owner'  => 'https://wa.me/' . $ownerWa . '?text=' . rawurlencode($ownerMsg),
                'client' => 'https://wa.me/' . $clientPhone . '?text=' . rawurlencode($clientMsg),
            ],
        ], 201);
    }
}

if (!function_exists('bk_route_list_bookings')) {
    function bk_route_list_bookings(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $rows = $d1->query('SELECT * FROM bookings ORDER BY created_at DESC');
        bk_json(['bookings' => array_map('bk_map_booking', $rows)]);
    }
}

if (!function_exists('bk_route_update_booking')) {
    function bk_route_update_booking(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $id = urldecode((string) ($match[1] ?? ''));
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
}

if (!function_exists('bk_route_delete_booking')) {
    function bk_route_delete_booking(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $id = urldecode((string) ($match[1] ?? ''));
        $d1->query('DELETE FROM bookings WHERE id = ?', [$id]);
        bk_json(['ok' => true]);
    }
}
