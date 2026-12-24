<?php
/**
 * ============================================================
 *  BARBERKING — GENERADOR DE VERSIONES ESTÁTICAS
 * ============================================================
 *  Renderiza index.php y admin.php con BK_STATIC=1 y escribe
 *  index.html y admin.html en la raíz del proyecto.
 *
 *  Uso:
 *    php tools/build-static.php
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Este script solo puede ejecutarse desde la terminal.\n");
}

$root = dirname(__DIR__);
putenv('BK_STATIC=1');
$_ENV['BK_STATIC'] = '1';
$_SERVER['BK_STATIC'] = '1';

/**
 * Renderiza una página PHP en un ámbito aislado y devuelve su HTML.
 */
function bk_build_page(string $root, string $page): string
{
    ob_start();
    try {
        require $root . '/' . $page;
    } catch (Throwable $e) {
        ob_end_clean();
        throw $e;
    }
    return (string) ob_get_clean();
}

$targets = [
    'index.php' => 'index.html',
    'admin.php' => 'admin.html',
];

$results = [];
foreach ($targets as $source => $target) {
    try {
        $html = bk_build_page($root, $source);
    } catch (Throwable $e) {
        fwrite(STDERR, "✗ Error al renderizar {$source}: " . $e->getMessage() . "\n");
        exit(1);
    }

    if ($html === '' || !str_contains($html, '</html>')) {
        fwrite(STDERR, "✗ {$source} no generó un documento HTML completo.\n");
        exit(1);
    }

    $note = "<!-- Generado desde {$source} con tools/build-static.php · edita el PHP y vuelve a ejecutar el script -->\n";
    $html = preg_replace('/<\/html>\s*$/', $note . '</html>', $html) ?? ($html . $note);

    if (file_put_contents($root . '/' . $target, $html) === false) {
        fwrite(STDERR, "✗ No se pudo escribir {$target}\n");
        exit(1);
    }
    $results[$target] = strlen($html);
}

foreach ($results as $target => $bytes) {
    echo "✓ {$target} generado (" . number_format($bytes) . " bytes)\n";
}
echo "Listo: versiones estáticas sincronizadas con PHP (BK_STATIC=1).\n";
