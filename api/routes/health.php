<?php
/**
 * Ruta: GET /api/health
 * Comprueba la conexión contra Cloudflare D1.
 */
declare(strict_types=1);

if (!function_exists('bk_route_health')) {
    function bk_route_health(string $method, string $route, BarberKingD1 $d1, array $match = []): void
    {
        $d1->first('SELECT 1 AS ok');
        bk_json([
            'ok'       => true,
            'brand'    => bk_env('BRAND_NAME', 'BarberKing'),
            'database' => 'cloudflare-d1',
            'runtime'  => 'php',
        ]);
    }
}
