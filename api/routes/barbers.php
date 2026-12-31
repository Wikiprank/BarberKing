<?php
/**
 * Gestión del equipo de barberos (admin):
 *   GET    /api/barbers
 *   POST   /api/barbers
 *   PATCH  /api/barbers/:id
 *   DELETE /api/barbers/:id
 */
declare(strict_types=1);

if (!function_exists('bk_barbers_with_images')) {
    function bk_barbers_with_images(BarberKingD1 $d1, bool $onlyActive = false): array
    {
        $sql = $onlyActive
            ? 'SELECT * FROM barbers WHERE is_active = 1 ORDER BY sort_order ASC'
            : 'SELECT * FROM barbers ORDER BY sort_order ASC, name ASC';
        $barbers = $d1->query($sql);
        $settings = $d1->query("SELECT key, value FROM settings WHERE key LIKE 'barber_image_%'");
        $images = [];
        foreach ($settings as $s) {
            $images[(string) $s['key']] = (string) $s['value'];
        }
        foreach ($barbers as &$b) {
            $key = 'barber_image_' . (string) $b['id'];
            if (isset($images[$key]) && $images[$key] !== '') {
                $b['image'] = $images[$key];
            }
            $spec = json_decode((string) ($b['specialties_json'] ?? '[]'), true);
            $b['specialties'] = is_array($spec) ? $spec : [];
        }
        unset($b);
        return $barbers;
    }
}

if (!function_exists('bk_parse_barber_input')) {
    function bk_parse_barber_input(array $body): array
    {
        $str = static fn ($v, int $max = 120): string => mb_substr(trim((string) ($v ?? '')), 0, $max);
        $specs = $body['specialties'] ?? [];
        if (!is_array($specs)) {
            $specs = preg_split('/[,;]/', (string) $specs) ?: [];
        }
        $specs = array_values(array_filter(array_map(static fn ($s) => trim((string) $s), $specs), 'strlen'));
        return [
            'name'        => $str($body['name'] ?? ''),
            'role'        => $str($body['role'] ?? '') ?: 'Master Barber',
            'experience'  => $str($body['experience'] ?? ''),
            'rating'      => $str($body['rating'] ?? '', 10) ?: '5.0',
            'reviews'     => max(0, (int) round((float) ($body['reviews'] ?? 0))),
            'image'       => $str($body['image'] ?? '', 400),
            'specialties' => array_slice($specs, 0, 12),
            'imageData'   => isset($body['imageData']) && is_string($body['imageData']) ? $body['imageData'] : null,
        ];
    }
}

if (!function_exists('bk_save_barber_image')) {
    function bk_save_barber_image(BarberKingD1 $d1, string $id, ?string $imageData, string $imageUrl): string
    {
        $key = 'barber_image_' . $id;
        if ($imageData !== null && preg_match('/^data:image\/(webp|jpeg|png);base64,/i', $imageData) && strlen($imageData) <= 250000) {
            $d1->query(
                "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')",
                [$key, $imageData]
            );
            return $imageData;
        }
        if ($imageData === '' || ($imageUrl !== '' && !str_starts_with($imageUrl, 'data:'))) {
            $d1->query('DELETE FROM settings WHERE key = ?', [$key]);
            return $imageUrl;
        }
        $cur = $d1->first('SELECT value FROM settings WHERE key = ?', [$key]);
        return $cur ? (string) $cur['value'] : $imageUrl;
    }
}

if (!function_exists('bk_route_barbers_list')) {
    function bk_route_barbers_list(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        bk_json(['barbers' => bk_barbers_with_images($d1)]);
    }
}

if (!function_exists('bk_route_barbers_create')) {
    function bk_route_barbers_create(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $input = bk_parse_barber_input(bk_body());
        if ($input['name'] === '') {
            bk_json(['error' => 'Escribe el nombre del barbero'], 400);
        }
        $slug = strtolower(trim(preg_replace('/[^a-z0-9]+/i', '-', iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $input['name']) ?: '') ?: 'barbero', '-'));
        $id = substr($slug, 0, 42) . '-' . bin2hex(random_bytes(3));
        $next = $d1->first('SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM barbers');
        $order = (int) ($next['n'] ?? 1);
        $image = bk_save_barber_image($d1, $id, $input['imageData'], $input['image']);
        $d1->query(
            'INSERT INTO barbers (id, name, role, experience, rating, reviews, image, specialties_json, is_active, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)',
            [$id, $input['name'], $input['role'], $input['experience'], $input['rating'],
             $input['reviews'], $image, json_encode($input['specialties'], JSON_UNESCAPED_UNICODE), $order]
        );
        bk_json(['ok' => true, 'barber' => ['id' => $id] + $input + ['image' => $image, 'is_active' => 1, 'sort_order' => $order]]);
    }
}

if (!function_exists('bk_route_barbers_update')) {
    function bk_route_barbers_update(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $id = rawurldecode((string) ($match[1] ?? ''));
        $existing = $d1->first('SELECT * FROM barbers WHERE id = ?', [$id]);
        if (!$existing) bk_json(['error' => 'Barbero no encontrado'], 404);
        $body = bk_body();
        $input = bk_parse_barber_input(array_merge($existing, [
            'specialties' => json_decode((string) ($existing['specialties_json'] ?? '[]'), true) ?: [],
        ], $body));
        $image = bk_save_barber_image($d1, $id, $input['imageData'], $input['image']);
        $isActive = array_key_exists('isActive', $body)
            ? ($body['isActive'] ? 1 : 0)
            : (int) ($existing['is_active'] ?? 1);
        $d1->query(
            'UPDATE barbers SET name = ?, role = ?, experience = ?, rating = ?, reviews = ?, image = ?, specialties_json = ?, is_active = ? WHERE id = ?',
            [$input['name'] ?: $existing['name'], $input['role'], $input['experience'], $input['rating'],
             $input['reviews'], $image, json_encode($input['specialties'], JSON_UNESCAPED_UNICODE), $isActive, $id]
        );
        bk_json(['ok' => true]);
    }
}

if (!function_exists('bk_route_barbers_delete')) {
    function bk_route_barbers_delete(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        bk_require_admin();
        $id = rawurldecode((string) ($match[1] ?? ''));
        $d1->query('UPDATE barbers SET is_active = 0 WHERE id = ?', [$id]);
        $d1->query('DELETE FROM settings WHERE key = ?', ['barber_image_' . $id]);
        bk_json(['ok' => true]);
    }
}
