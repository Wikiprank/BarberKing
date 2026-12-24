<?php
/**
 * ============================================================
 *  BARBERKING — BOOTSTRAP CENTRAL (PHP)
 * ============================================================
 *  Carga variables de entorno (.env), helpers de seguridad,
 *  iconos SVG y la configuración base compartida por todo el sitio.
 */
declare(strict_types=1);

if (!function_exists('bk_load_env')) {
    function bk_load_env(string $path): void
    {
        if (!is_file($path) || !is_readable($path)) {
            return;
        }
        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            return;
        }
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }
            $pos = strpos($trimmed, '=');
            if ($pos === false) {
                continue;
            }
            $key = trim(substr($trimmed, 0, $pos));
            $val = trim(substr($trimmed, $pos + 1));
            $val = trim($val, "\"'");
            if ($key !== '' && getenv($key) === false) {
                putenv("{$key}={$val}");
                $_ENV[$key] = $val;
            }
        }
    }
}

bk_load_env(__DIR__ . '/../.env');
bk_load_env(__DIR__ . '/../config/.env');

if (!function_exists('bk_env')) {
    function bk_env(string $key, string $default = ''): string
    {
        $val = getenv($key);
        return $val === false ? $default : (string) $val;
    }
}

if (!function_exists('h')) {
    function h(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}

if (!function_exists('bk_digits')) {
    function bk_digits(string $value): string
    {
        return preg_replace('/\D+/', '', $value) ?? '';
    }
}

if (!function_exists('bk_static')) {
    /** true cuando se genera la versión HTML estática (tools/build-static.php). */
    function bk_static(): bool
    {
        return bk_env('BK_STATIC') === '1';
    }
}

if (!function_exists('bk_href')) {
    /** Enlaza páginas .php o su equivalente .html cuando se compila en modo estático. */
    function bk_href(string $page): string
    {
        if (!bk_static()) {
            return $page;
        }
        return match ($page) {
            'index.php' => 'index.html',
            'admin.php' => 'admin.html',
            default => $page,
        };
    }
}

if (!function_exists('bk_d1_configured')) {
    function bk_d1_configured(): bool
    {
        return bk_env('CF_ACCOUNT_ID') !== ''
            && bk_env('CF_D1_DATABASE_ID') !== ''
            && bk_env('CF_API_TOKEN') !== '';
    }
}

require_once __DIR__ . '/icons.php';

$bkConfig = [
    'brandName'    => bk_env('BRAND_NAME', 'BarberKing'),
    'tagline'      => bk_env('BRAND_TAGLINE', 'Alta Barbería Futurista & Precisión Real'),
    'address'      => bk_env('SHOP_ADDRESS', 'Av. Principal 402, Distrito Diseño, Nivel 2'),
    'city'         => bk_env('SHOP_CITY', 'Distrito Diseño'),
    'hoursLabel'   => bk_env('SHOP_HOURS', 'Mar – Dom · 10:00 AM – 9:00 PM'),
    'currency'     => bk_env('CURRENCY', '$'),
    'ownerName'    => bk_env('OWNER_NAME', 'Dueño BarberKing'),
    'ownerWhatsapp'=> bk_digits(bk_env('OWNER_WHATSAPP', '18095550199')),
    'ownerPhone'   => bk_env('OWNER_DISPLAY_PHONE', '+1 (809) 555-0199'),
    'ownerEmail'   => bk_env('OWNER_EMAIL', 'dueno@barberking.com'),
    // Las versiones estáticas se abren sin backend (file://): el JS detecta D1 si se sirven por HTTP.
    'd1Configured' => bk_static() ? false : bk_d1_configured(),
];
