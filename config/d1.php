<?php
/**
 * ============================================================
 *  BARBERKING — CLIENTE PHP PARA CLOUDFLARE D1 (HTTP REST API)
 * ============================================================
 *  Permite usar Cloudflare D1 desde cualquier servidor PHP
 *  (XAMPP, Laragon, cPanel, Apache, Nginx) usando cURL.
 *
 *  Variables requeridas en .env (ver config/env.example):
 *    CF_ACCOUNT_ID=...
 *    CF_D1_DATABASE_ID=...
 *    CF_API_TOKEN=...
 */
declare(strict_types=1);

class BarberKingD1
{
    private string $accountId;
    private string $databaseId;
    private string $apiToken;

    public function __construct(?string $accountId = null, ?string $databaseId = null, ?string $apiToken = null)
    {
        $this->accountId  = $accountId  ?? bk_env('CF_ACCOUNT_ID');
        $this->databaseId = $databaseId ?? bk_env('CF_D1_DATABASE_ID');
        $this->apiToken   = $apiToken   ?? bk_env('CF_API_TOKEN');
    }

    public function isConfigured(): bool
    {
        return $this->accountId !== '' && $this->databaseId !== '' && $this->apiToken !== '';
    }

    /**
     * Ejecuta una consulta SQL parametrizada contra Cloudflare D1.
     *
     * @param string $sql
     * @param array<int, string|int|float|bool|null> $params
     * @return array<int, array<string, mixed>> Filas devueltas
     */
    public function query(string $sql, array $params = []): array
    {
        if (!$this->isConfigured()) {
            throw new RuntimeException('Cloudflare D1 no está configurado. Completa CF_ACCOUNT_ID, CF_D1_DATABASE_ID y CF_API_TOKEN en .env');
        }
        if (!function_exists('curl_init')) {
            throw new RuntimeException('La extensión PHP cURL no está habilitada.');
        }

        $endpoint = sprintf(
            'https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query',
            rawurlencode($this->accountId),
            rawurlencode($this->databaseId)
        );

        $payload = json_encode([
            'sql'    => $sql,
            'params' => array_values($params),
        ], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);

        $ch = curl_init($endpoint);
        $options = [
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => $payload,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 15,
            CURLOPT_HTTPHEADER     => [
                'Authorization: Bearer ' . $this->apiToken,
                'Content-Type: application/json',
            ],
        ];

        // En Windows/XAMPP es común que PHP no encuentre un bundle de CAs.
        // Se puede fijar CF_CA_BUNDLE en .env o confiar en curl.cainfo / openssl.cafile.
        $caBundle = bk_env('CF_CA_BUNDLE');
        if ($caBundle !== '' && !is_file($caBundle) && !preg_match('#^([A-Za-z]:[\\\\/]|/)#', $caBundle)) {
            $candidate = dirname(__DIR__) . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $caBundle);
            if (is_file($candidate)) {
                $caBundle = $candidate;
            }
        }
        if ($caBundle === '') {
            $caBundle = (string) ini_get('curl.cainfo');
        }
        if (($caBundle === '' || !is_file($caBundle)) && (string) ini_get('openssl.cafile') !== '') {
            $caBundle = (string) ini_get('openssl.cafile');
        }
        if ($caBundle !== '' && is_file($caBundle)) {
            $options[CURLOPT_CAINFO] = $caBundle;
        }
        curl_setopt_array($ch, $options);

        $raw = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($raw === false) {
            throw new RuntimeException('Error de conexión con Cloudflare D1: ' . $curlErr);
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded) || empty($decoded['success']) || $httpCode >= 400) {
            $errMsg = $decoded['errors'][0]['message'] ?? "HTTP {$httpCode}";
            throw new RuntimeException('Error D1: ' . $errMsg);
        }

        $firstResult = $decoded['result'][0] ?? [];
        return $firstResult['results'] ?? [];
    }

    /**
     * Devuelve la primera fila o null.
     *
     * @param string $sql
     * @param array<int, string|int|float|bool|null> $params
     * @return array<string, mixed>|null
     */
    public function first(string $sql, array $params = []): ?array
    {
        $rows = $this->query($sql, $params);
        return $rows[0] ?? null;
    }
}
