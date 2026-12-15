<?php

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit;
}
if (!is_string($_POST['username'] ?? null) || trim($_POST['username']) === '' ||
    !is_string($_POST['password'] ?? null) || $_POST['password'] === '') {
    http_response_code(400);
    exit('Попълнете задължителните полета.');
}

if (!filter_var($_POST['email'] ?? '', FILTER_VALIDATE_EMAIL) ||
    !preg_match('/^.{6,}$/us', $_POST['password']) ||
    ($_POST['confirm_password'] ?? null) !== $_POST['password']) {
    http_response_code(400);
    exit('Проверете имейла и двете полета за парола.');
}
require __DIR__ . '/config.php';

$username = trim($_POST['username']);
$email = $_POST['email'];
$password = $_POST['password'];

// Хеширане на паролата
$hashed_password = password_hash($password, PASSWORD_DEFAULT);

// Проверка дали потребителят съществува
$sql_check = "SELECT * FROM users WHERE username = ? OR email = ?";
$stmt = $conn->prepare($sql_check);
$stmt->bind_param("ss", $username, $email);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows > 0) {
    echo "Потребител с това име или имейл вече съществува.";
} else {
    $sql = "INSERT INTO users (username, email, password) VALUES (?, ?, ?)";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("sss", $username, $email, $hashed_password);

    if ($stmt->execute()) {
        echo "Регистрацията е успешна. <a href='login.php'>Влез</a>";
    } else {
        echo "Грешка при регистрацията.";
    }
}
$conn->close();
?>
