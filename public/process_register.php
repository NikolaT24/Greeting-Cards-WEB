<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/accounts.php';

[$name, $password] = accountCredentials('register.php');
$email = is_string($_POST['email'] ?? null) ? trim($_POST['email']) : '';
if (strlen($email) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    accountError(400, 'Въведете валиден имейл до 100 знака.', 'register.php');
}

// Bcrypt only uses the first 72 bytes. Never silently truncate a new password.
if (!preg_match('/\A.{6,}\z/us', $password) || strlen($password) > 72
    || ($_POST['confirm_password'] ?? null) !== $password) {
    accountError(400, 'Паролите трябва да съвпадат и да съдържат поне 6 знака и до 72 байта.', 'register.php');
}

$db = accountConnection('register.php');
$hash = password_hash($password, PASSWORD_DEFAULT);
try {
    // Let the unique constraints arbitrate concurrent registrations.
    $statement = $db->prepare('INSERT INTO users (username, email, password) VALUES (?, ?, ?)');
    $statement->bind_param('sss', $name, $email, $hash);
    $statement->execute();
} catch (mysqli_sql_exception $error) {
    if ($error->getCode() === 1062) {
        accountError(409, 'Потребител с това име или имейл вече съществува.', 'register.php');
    }
    accountError(503, 'Регистрацията временно е недостъпна.', 'register.php');
}

$_SESSION['registered'] = true;
header('Location: login.php', true, 303);
exit;
