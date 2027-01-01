<?php
/**
 * Rutas de agenda (bloqueos) y clientes (CRM) para la API PHP:
 *   GET    /api/time-off
 *   POST   /api/time-off
 *   DELETE /api/time-off/{id}
 *   GET    /api/clients
 *   GET    /api/clients/{id}/bookings
 *   PATCH  /api/clients/{id}
 *   DELETE /api/clients/{id}
 */
declare(strict_types=1);

if (!function_exists('bk_map_time_off')) {
    function bk_map_time_off(array $r): array
    {
        return [
            'id'        => (string) $r['id'],
            'barberId'  => (string) $r['barber_id'],
            'startDate' => (string) $r['start_date'],
            'endDate'   => (string) $r['end_date'],
            'startTime' => (string) ($r['start_time'] ?? ''),
            'endTime'   => (string) ($r['end_time'] ?? ''),
            'allDay'    => (int) ($r['all_day'] ?? 1) === 1,
            'reason'    => (string) ($r['reason'] ?? ''),
            'createdAt' => (string) ($r['created_at'] ?? ''),
        ];
    }
}

if (!function_exists('bk_map_client')) {
    function bk_map_client(array $r): array
    {
        return [
            'id'                => (string) $r['id'],
            'phone'             => (string) $r['id'],
            'name'              => (string) ($r['name'] ?? ''),
            'email'             => (string) ($r['email'] ?? ''),
            'birthday'          => (string) ($r['birthday'] ?? ''),
            'notes'             => (string) ($r['notes'] ?? ''),
            'totalBookings'     => (int) ($r['total_bookings'] ?? 0),
            'completedBookings' => (int) ($r['completed_bookings'] ?? 0),
            'cancelledBookings' => (int) ($r['cancelled_bookings'] ?? 0),
            'totalSpent'        => (float) ($r['total_spent'] ?? 0),
            'lastVisit'         => (string) ($r['last_visit'] ?? ''),
            'lastBookingDate'   => (string) ($r['last_booking_date'] ?? ''),
            'firstBookingDate'  => (string) ($r['first_visit'] ?? ''),
            'createdAt'         => (string) ($r['created_at'] ?? ''),
            'updatedAt'         => (string) ($r['updated_at'] ?? ''),
        ];
    }
}

if (!function_exists('bk_valid_date')) {
    function bk_valid_date(string $value): bool
    {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            return false;
        }
        [$y, $m, $d] = array_map('intval', explode('-', $value));
        return checkdate($m, $d, $y);
    }
}

if (!function_exists('bk_route_time_off_list')) {
    function bk_route_time_off_list(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $rows = $d1->query('SELECT * FROM time_off ORDER BY start_date ASC, start_time ASC LIMIT 300');
        bk_json(['blocks' => array_map('bk_map_time_off', $rows)]);
    }
}

if (!function_exists('bk_route_time_off_create')) {
    function bk_route_time_off_create(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $body = bk_body();
        $allDayRaw = $body['allDay'] ?? true;
        $allDay = !($allDayRaw === false || $allDayRaw === 0 || $allDayRaw === '0' || $allDayRaw === 'false');
        $startDate = trim((string) ($body['startDate'] ?? ''));
        $endDate = trim((string) ($body['endDate'] ?? '')) ?: $startDate;
        if (!bk_valid_date($startDate) || !bk_valid_date($endDate)) {
            bk_json(['error' => 'Fechas inválidas para el bloqueo'], 400);
        }
        if ($startDate > $endDate) {
            bk_json(['error' => 'La fecha final debe ser igual o posterior a la inicial'], 400);
        }
        $startTime = '';
        $endTime = '';
        if (!$allDay) {
            $startTime = trim((string) ($body['startTime'] ?? ''));
            $endTime = trim((string) ($body['endTime'] ?? ''));
            $timePattern = '/^\d{2}:\d{2}$/';
            if (!preg_match($timePattern, $startTime) || !preg_match($timePattern, $endTime)) {
                bk_json(['error' => 'Indica hora de inicio y fin válidas'], 400);
            }
            if ($startTime >= $endTime) {
                bk_json(['error' => 'La hora final debe ser posterior a la inicial'], 400);
            }
        }
        $rawBarber = trim((string) ($body['barberId'] ?? '*'));
        $barberId = ($rawBarber === '' || $rawBarber === 'all') ? '*' : $rawBarber;
        if ($barberId !== '*') {
            $barber = $d1->first('SELECT id FROM barbers WHERE id = ?', [$barberId]);
            if (!$barber) {
                bk_json(['error' => 'Barbero no encontrado'], 400);
            }
        }
        $id = bin2hex(random_bytes(12));
        $reason = mb_substr(trim((string) ($body['reason'] ?? '')), 0, 200);
        $d1->query(
            'INSERT INTO time_off (id, barber_id, start_date, end_date, start_time, end_time, all_day, reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [$id, $barberId, $startDate, $endDate, $startTime, $endTime, $allDay ? 1 : 0, $reason]
        );
        $row = $d1->first('SELECT * FROM time_off WHERE id = ?', [$id]);
        bk_json(['ok' => true, 'block' => $row ? bk_map_time_off($row) : null]);
    }
}

if (!function_exists('bk_route_time_off_delete')) {
    function bk_route_time_off_delete(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $id = urldecode((string) ($match[1] ?? ''));
        $d1->query('DELETE FROM time_off WHERE id = ?', [$id]);
        bk_json(['ok' => true]);
    }
}

if (!function_exists('bk_route_clients_list')) {
    function bk_route_clients_list(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $limit = max(1, min(500, (int) ($_GET['limit'] ?? 200)));
        $offset = max(0, (int) ($_GET['offset'] ?? 0));
        $search = trim((string) ($_GET['search'] ?? ''));
        $search = mb_substr($search, 0, 80);
        $where = '';
        $params = [];
        if ($search !== '') {
            $where = 'WHERE (c.name LIKE ? OR c.email LIKE ? OR c.id LIKE ?)';
            $like = '%' . $search . '%';
            $params = [$like, $like, $like];
        }
        $countRow = $d1->first("SELECT COUNT(*) AS n FROM clients c $where", $params);
        $sql = "SELECT c.*,
                  COALESCE(s.total_bookings, 0) AS total_bookings,
                  COALESCE(s.completed_bookings, 0) AS completed_bookings,
                  COALESCE(s.cancelled_bookings, 0) AS cancelled_bookings,
                  COALESCE(s.total_spent, 0) AS total_spent,
                  s.last_visit, s.first_visit, s.last_booking_date
                FROM clients c
                LEFT JOIN (
                  SELECT client_phone,
                         COUNT(*) AS total_bookings,
                         SUM(CASE WHEN status = 'completada' THEN 1 ELSE 0 END) AS completed_bookings,
                         SUM(CASE WHEN status = 'cancelada' THEN 1 ELSE 0 END) AS cancelled_bookings,
                         SUM(CASE WHEN status = 'completada' THEN price ELSE 0 END) AS total_spent,
                         MAX(CASE WHEN status = 'completada' THEN booking_date ELSE NULL END) AS last_visit,
                         MIN(booking_date) AS first_visit,
                         MAX(booking_date) AS last_booking_date
                  FROM bookings
                  GROUP BY client_phone
                ) s ON s.client_phone = c.id
                $where
                ORDER BY COALESCE(s.last_booking_date, '') DESC, c.updated_at DESC
                LIMIT ? OFFSET ?";
        $rows = $d1->query($sql, array_merge($params, [$limit, $offset]));
        bk_json([
            'clients' => array_map('bk_map_client', $rows),
            'total'   => (int) ($countRow['n'] ?? 0),
            'limit'   => $limit,
            'offset'  => $offset,
        ]);
    }
}

if (!function_exists('bk_route_client_bookings')) {
    function bk_route_client_bookings(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $phone = urldecode((string) ($match[1] ?? ''));
        $rows = $d1->query(
            "SELECT * FROM bookings WHERE client_phone = ? ORDER BY booking_date DESC, booking_time DESC LIMIT 200",
            [$phone]
        );
        bk_json(['bookings' => array_map('bk_map_booking', $rows)]);
    }
}

if (!function_exists('bk_route_client_update')) {
    function bk_route_client_update(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $id = urldecode((string) ($match[1] ?? ''));
        $existing = $d1->first('SELECT * FROM clients WHERE id = ?', [$id]);
        if (!$existing) {
            bk_json(['error' => 'Cliente no encontrado'], 404);
        }
        $body = bk_body();
        $name = array_key_exists('name', $body) ? mb_substr(trim((string) $body['name']), 0, 120) : (string) $existing['name'];
        $email = array_key_exists('email', $body) ? mb_substr(trim((string) $body['email']), 0, 160) : (string) $existing['email'];
        $birthday = array_key_exists('birthday', $body) ? trim((string) $body['birthday']) : (string) ($existing['birthday'] ?? '');
        $notes = array_key_exists('notes', $body) ? mb_substr(trim((string) $body['notes']), 0, 1500) : (string) ($existing['notes'] ?? '');
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            bk_json(['error' => 'Correo electrónico inválido'], 400);
        }
        if ($birthday !== '' && !bk_valid_date($birthday)) {
            bk_json(['error' => 'Fecha de cumpleaños inválida (usa AAAA-MM-DD)'], 400);
        }
        $d1->query(
            "UPDATE clients SET name = ?, email = ?, birthday = ?, notes = ?, updated_at = datetime('now') WHERE id = ?",
            [$name, $email, $birthday, $notes, $id]
        );
        bk_json(['ok' => true]);
    }
}

if (!function_exists('bk_route_client_delete')) {
    function bk_route_client_delete(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $id = urldecode((string) ($match[1] ?? ''));
        $d1->query('DELETE FROM clients WHERE id = ?', [$id]);
        bk_json(['ok' => true]);
    }
}
