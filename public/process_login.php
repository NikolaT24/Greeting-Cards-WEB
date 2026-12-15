<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/accounts.php';

[$name, $password] = accountCredentials('login.php');
$db = accountConnection('login.php');
try {
    $statement = $db->prepare('SELECT id, username, password FROM users WHERE username = ?');
    $statement->bind_param('s', $name);
    $statement->execute();
    $statement->bind_result($id, $username, $hash);
    if (!$statement->fetch() || !password_verify($password, $hash)) {
        accountError(401, 'Грешно потребителско име или парола.');
    }
} catch (mysqli_sql_exception $error) {
    accountError(503, 'Входът временно е недостъпен.');
}

session_regenerate_id(true);
$_SESSION = [
    'user_id' => $id,
    'username' => $username,
    'csrf' => bin2hex(random_bytes(32)),
];
header('Location: login.php', true, 303);
exit;
