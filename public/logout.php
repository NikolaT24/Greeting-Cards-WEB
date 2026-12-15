<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/accounts.php';

accountPostOnly();
checkAccountToken('login.php');
$_SESSION = [];
$cookie = session_get_cookie_params();
setcookie(session_name(), '', [
    'expires' => time() - 3600,
    'path' => $cookie['path'],
    'domain' => $cookie['domain'],
    'secure' => $cookie['secure'],
    'httponly' => true,
    'samesite' => $cookie['samesite'],
]);
session_destroy();
header('Location: login.php', true, 303);
exit;
