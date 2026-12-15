<?php
declare(strict_types=1);

// Only account requests need mysqli. The card editor works independently.
function accountDatabaseConfigured(): bool
{
    return extension_loaded('mysqli')
        && (string) getenv('CARD_DB_USER') !== ''
        && (string) getenv('CARD_DB_PASSWORD') !== '';
}

function accountDatabase(): mysqli
{
    $port = filter_var(getenv('CARD_DB_PORT') ?: '3306', FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1, 'max_range' => 65535],
    ]);
    if (!$port || !accountDatabaseConfigured()) {
        throw new RuntimeException('Account database is not configured.');
    }

    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    $db = new mysqli(
        getenv('CARD_DB_HOST') ?: '127.0.0.1',
        getenv('CARD_DB_USER'),
        getenv('CARD_DB_PASSWORD'),
        getenv('CARD_DB_NAME') ?: 'user_auth',
        $port
    );
    $db->set_charset('utf8mb4');
    return $db;
}
