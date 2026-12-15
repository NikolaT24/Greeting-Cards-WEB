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
require __DIR__ . '/config.php';
session_start();

$username = trim($_POST['username']);
$password = $_POST['password'];

// Извличане на потребителя
$sql = "SELECT * FROM users WHERE username = ?";
$stmt = $conn->prepare($sql);
$stmt->bind_param("s", $username);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows === 1) {
    $user = $result->fetch_assoc();
    if (password_verify($password, $user['password'])) {
        session_regenerate_id(true);
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['username'] = $user['username'];
        echo "Успешен вход! <a href='logout.php'>Изход</a>";
    } else {
        echo "Грешна парола.";
    }
} else {
    echo "Потребителят не съществува.";
}
$conn->close();
?>
