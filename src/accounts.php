<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

function accountSession(): void
{
    session_name('greeting_cards');
    $started = @session_start([
        'use_strict_mode' => true,
        'use_only_cookies' => true,
        'cookie_httponly' => true,
        'cookie_secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'cookie_samesite' => 'Lax',
    ]);
    if (!$started) {
        accountError(503, 'Сесиите временно са недостъпни.');
    }
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
}

function accountError(int $status, string $message, string $page = 'login.php'): never
{
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    ?>
<!DOCTYPE html>
<html lang="bg">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Грешка при заявката</title>
  <link rel="stylesheet" href="css/accounts.css">
</head>
<body>
  <main>
    <h1>Грешка при заявката</h1>
    <p role="alert"><?= htmlspecialchars($message, ENT_QUOTES, 'UTF-8') ?></p>
    <a href="<?= htmlspecialchars($page, ENT_QUOTES, 'UTF-8') ?>">Към формуляра</a>
    <a href="homepage.html">Начало</a>
  </main>
</body>
</html>
    <?php
    exit;
}

function accountPostOnly(): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        accountError(405, 'Използвайте формуляра.');
    }
}

function checkAccountToken(string $page): void
{
    accountSession();
    $token = $_POST['csrf'] ?? null;
    if (!is_string($token) || !hash_equals($_SESSION['csrf'], $token)) {
        accountError(403, 'Формулярът е изтекъл. Отворете го отново.', $page);
    }
}

function accountCredentials(string $page): array
{
    accountPostOnly();
    $name = $_POST['username'] ?? null;
    $name = is_string($name) ? preg_replace('/^\s+|\s+$/u', '', $name) : null;
    $password = $_POST['password'] ?? null;
    if (!is_string($name) || !preg_match('/\A[^\p{Cc}]{1,50}\z/u', $name)
        || !is_string($password) || $password === '' || str_contains($password, "\0")) {
        accountError(400, 'Въведете име до 50 знака и парола.', $page);
    }
    return [$name, $password];
}

function accountConnection(string $page): mysqli
{
    if (!accountDatabaseConfigured()) {
        accountError(503, 'Услугата за потребителски профили не е конфигурирана.', $page);
    }
    checkAccountToken($page);
    try {
        return accountDatabase();
    } catch (RuntimeException $error) {
        accountError(503, 'Връзката с базата данни е недостъпна.', $page);
    }
}
