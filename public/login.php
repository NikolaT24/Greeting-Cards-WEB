<?php
require_once __DIR__ . '/../src/accounts.php';
accountSession();
$registered = $_SESSION['registered'] ?? false;
unset($_SESSION['registered']);
?>
<!DOCTYPE html>
<html lang="bg">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Вход</title>
  <link rel="stylesheet" href="css/accounts.css">
  <script defer src="js/validate.js"></script>
</head>
<body>
  <main>
    <?php if (isset($_SESSION['user_id'])): ?>
      <h1>Успешен вход!</h1>
      <p>Здравейте, <?= htmlspecialchars($_SESSION['username'], ENT_QUOTES, 'UTF-8') ?>!</p>
      <a href="create-card.html">Създай картичка</a>
      <form method="post" action="logout.php">
        <input type="hidden" name="csrf" value="<?= $_SESSION['csrf'] ?>">
        <button type="submit">Изход</button>
      </form>
    <?php else: ?>
      <h1>Вход</h1>
      <?php if ($registered): ?>
        <p role="status">Регистрацията е успешна. Влезте в профила си.</p>
      <?php endif; ?>
      <form method="post" action="process_login.php">
        <input type="hidden" name="csrf" value="<?= $_SESSION['csrf'] ?>">
        <label for="username">Потребителско име</label>
        <input type="text" id="username" name="username" autocomplete="username" required>
        <label for="password">Парола</label>
        <input type="password" id="password" name="password" autocomplete="current-password" required>
        <button type="submit">Влез</button>
      </form>
      <a href="register.php">Нямаш акаунт? Регистрирай се</a>
    <?php endif; ?>
    <a href="homepage.html">Начало</a>
  </main>
</body>
</html>
