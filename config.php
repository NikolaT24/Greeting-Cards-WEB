<?php
// The editor and PNG download do not require the optional account database.
$user = getenv('CARD_DB_USER');
$password = getenv('CARD_DB_PASSWORD');
if (!$user || $password === false || $password === '' || !extension_loaded('mysqli')) {
    http_response_code(503);
    exit('Услугата за потребителски профили не е конфигурирана.');
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
try {
    $conn = new mysqli(getenv('CARD_DB_HOST') ?: '127.0.0.1', $user, $password,
                       getenv('CARD_DB_NAME') ?: 'user_auth');
    $conn->set_charset('utf8mb4');
} catch (mysqli_sql_exception $e) {
    http_response_code(503);
    exit('Връзката с базата данни е недостъпна.');
}
