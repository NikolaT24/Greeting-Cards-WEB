<?php
declare(strict_types=1);

// The built-in PHP server can fall back to index.php for missing assets.
if (PHP_SAPI === 'cli-server'
    && !in_array(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), ['/', '/index.php'], true)) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Страницата не е намерена.');
}
require __DIR__ . '/homepage.html';
