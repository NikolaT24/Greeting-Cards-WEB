<?php
require_once __DIR__ . '/../src/accounts.php';
accountSession();
if (isset($_SESSION['user_id'])) {
    header('Location: login.php', true, 303);
    exit;
}
?>
<!DOCTYPE html>
<html lang="bg">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Регистрация</title>
  <link rel="stylesheet" href="css/accounts.css">
  <script defer src="js/validate.js"></script>
</head>
<body>
  <main>
    <h1>Регистрация</h1>
    <form method="post" action="process_register.php">
      <input type="hidden" name="csrf" value="<?= $_SESSION['csrf'] ?>">
      <label for="username">Потребителско име</label>
      <input type="text" id="username" name="username" autocomplete="username" required>
      <label for="email">Имейл</label>
      <input type="email" id="email" name="email" maxlength="100" autocomplete="email" required>
      <label for="password">Парола</label>
      <input type="password" id="password" name="password" autocomplete="new-password" aria-describedby="hint" required>
      <small id="hint">Поне 6 знака, до 72 байта.</small>
      <label for="confirm_password">Повтори паролата</label>
      <input type="password" id="confirm_password" name="confirm_password" autocomplete="new-password" required>
      <button type="submit">Регистрирай се</button>
    </form>
    <a href="login.php">Вече имаш акаунт? Влез</a>
    <a href="homepage.html">Начало</a>
  </main>
</body>
</html>
