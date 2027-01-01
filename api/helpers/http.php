<?php
/**
 * ============================================================
 *  BARBERKING — HELPERS HTTP DE LA API PHP
 * ============================================================
 *  Respuestas JSON, lectura de cuerpo y control de acceso admin.
 */
declare(strict_types=1);

if (!function_exists('bk_json')) {
    /**
     * Envía una respuesta JSON y termina la ejecución.
     */
    function bk_json(array $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
}

if (!function_exists('bk_body')) {
    /**
     * Lee y decodifica el cuerpo JSON de la petición.
     *
     * @return array<string, mixed>
     */
    function bk_body(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }
        $data = json_decode($raw, true);
        return is_array($data) ? $data : [];
    }
}

if (!function_exists('bk_require_admin')) {
    /**
     * Exige la cabecera x-admin-pin válida o responde 401.
     */
    function bk_require_admin(): void
    {
        $expected = (string) bk_env('ADMIN_PIN', '');
        $provided = (string) ($_SERVER['HTTP_X_ADMIN_PIN'] ?? '');
        if ($expected === '' || !hash_equals($expected, $provided)) {
            bk_json(['error' => 'PIN de administrador inválido'], 401);
        }
    }
}
