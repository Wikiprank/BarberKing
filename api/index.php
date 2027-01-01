<?php
/**
 * ============================================================
 *  BARBERKING — FRONT CONTROLLER DE LA API REST EN PHP + D1
 * ============================================================
 *  Funciona con Apache (.htaccess -> /api/...) y con el servidor
 *  embebido de PHP (/api/index.php?route=...).
 *
 *  Organización:
 *    api/helpers/   → respuestas JSON, lectura de body, auth y mapeos
 *    api/routes/    → un archivo por recurso (health, catalog, bookings...)
 *    config/d1.php  → cliente HTTP de Cloudflare D1
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../config/d1.php';

require_once __DIR__ . '/helpers/http.php';
require_once __DIR__ . '/helpers/bookings.php';

require_once __DIR__ . '/routes/health.php';
require_once __DIR__ . '/routes/catalog.php';
require_once __DIR__ . '/routes/availability.php';
require_once __DIR__ . '/routes/bookings.php';
require_once __DIR__ . '/routes/settings.php';
require_once __DIR__ . '/routes/payroll.php';
require_once __DIR__ . '/routes/barbers.php';
require_once __DIR__ . '/routes/custom-reminders.php';
require_once __DIR__ . '/routes/maintenance.php';
require_once __DIR__ . '/routes/agenda-clients.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, x-admin-pin');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Determina la ruta desde ?route=... o desde REQUEST_URI (/api/...)
$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$route = trim((string) ($_GET['route'] ?? ''), '/');
if ($route === '') {
    $uriPath = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
    $route = trim((string) preg_replace('#^.*/api(?:/index\.php)?/?#', '', $uriPath), '/');
}

$d1 = new BarberKingD1();

// Sin credenciales D1 la API responde 503; el frontend requiere una base de datos activa.
if (!$d1->isConfigured()) {
    bk_json([
        'ok'       => false,
        'error'    => 'Cloudflare D1 aún no está configurado en .env',
        'database' => 'unconfigured',
    ], 503);
}

/**
 * Tabla de ruteo: [método HTTP, patrón regex de ruta, handler].
 * Cada handler recibe ($method, $route, $d1, $match) y responde con bk_json().
 */
$routes = [
    ['GET',    '#^(?:health)?$#',                  'bk_route_health'],
    ['GET',    '#^catalog$#',                      'bk_route_catalog'],
    ['GET',    '#^availability$#',                 'bk_route_availability'],
    ['POST',   '#^bookings$#',                     'bk_route_create_booking'],
    ['GET',    '#^bookings$#',                     'bk_route_list_bookings'],
    ['PATCH',  '#^bookings/([^/]+)$#',             'bk_route_update_booking'],
    ['DELETE', '#^bookings/([^/]+)$#',             'bk_route_delete_booking'],
    ['GET',    '#^settings$#',                     'bk_route_get_settings'],
    ['PUT',    '#^settings$#',                     'bk_route_put_settings'],
    ['GET',    '#^payroll$#',                      'bk_route_payroll_list'],
    ['POST',   '#^payroll$#',                      'bk_route_payroll_create'],
    ['DELETE', '#^payroll/([^/]+)$#',              'bk_route_payroll_delete'],
    ['GET',    '#^barbers$#',                      'bk_route_barbers_list'],
    ['POST',   '#^barbers$#',                      'bk_route_barbers_create'],
    ['PATCH',  '#^barbers/([^/]+)$#',              'bk_route_barbers_update'],
    ['DELETE', '#^barbers/([^/]+)$#',              'bk_route_barbers_delete'],
    ['GET',    '#^custom-reminders$#',             'bk_route_custom_reminders_list'],
    ['POST',   '#^custom-reminders$#',             'bk_route_custom_reminders_create'],
    ['PATCH',  '#^custom-reminders/([^/]+)$#',     'bk_route_custom_reminders_update'],
    ['DELETE', '#^custom-reminders/([^/]+)$#',     'bk_route_custom_reminders_delete'],
    ['POST',   '#^custom-reminders/([^/]+)/send$#','bk_route_custom_reminders_send'],
    ['GET',    '#^time-off$#',                     'bk_route_time_off_list'],
    ['POST',   '#^time-off$#',                     'bk_route_time_off_create'],
    ['DELETE', '#^time-off/([^/]+)$#',             'bk_route_time_off_delete'],
    ['GET',    '#^clients$#',                      'bk_route_clients_list'],
    ['GET',    '#^clients/([^/]+)/bookings$#',     'bk_route_client_bookings'],
    ['PATCH',  '#^clients/([^/]+)$#',              'bk_route_client_update'],
    ['DELETE', '#^clients/([^/]+)$#',              'bk_route_client_delete'],
    ['GET',    '#^connection-status$#',            'bk_route_connection_status'],
    ['POST',   '#^reset-data$#',                   'bk_route_reset_data'],
    ['POST',   '#^test-notifications$#',           'bk_route_test_notifications'],
];

try {
    foreach ($routes as [$routeMethod, $pattern, $handler]) {
        if ($routeMethod === $method && preg_match($pattern, $route, $match)) {
            $handler($method, $route, $d1, $match);
        }
    }
    bk_json(['error' => 'Ruta no encontrada'], 404);
} catch (Throwable $e) {
    bk_json(['error' => $e->getMessage()], 500);
}
