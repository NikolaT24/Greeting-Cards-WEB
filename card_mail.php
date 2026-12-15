<?php
use PHPMailer\PHPMailer\PHPMailer;

function mailError(int $status, string $message): never {
    http_response_code($status);
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

// Both editor and recipient-list requests use the same validated mail path.
function deliverCard(bool $bulk): void {
    header('Content-Type: application/json; charset=utf-8');
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        mailError(405, 'Използвайте POST.');
    }
    $host = getenv('CARD_SMTP_HOST');
    $user = getenv('CARD_SMTP_USER');
    $password = getenv('CARD_SMTP_PASSWORD');
    $from = getenv('CARD_SMTP_FROM');
    if (getenv('CARD_MAIL_ENABLED') !== '1' || !$host || !$user || !$password ||
        !filter_var($from, FILTER_VALIDATE_EMAIL) || !extension_loaded('openssl')) {
        mailError(503, 'Изпращането по имейл не е конфигурирано.');
    }

    $body = file_get_contents('php://input', false, null, 0, 8_000_001);
    if ($body === false || strlen($body) > 8_000_000) {
        mailError(413, 'Картичката е твърде голяма.');
    }
    $data = json_decode($body, true);
    $to = $data[$bulk ? 'email' : 'to'] ?? null;
    $name = $bulk ? ($data['name'] ?? null) : '';
    $subject = $bulk ? 'Картичка за теб' : ($data['subject'] ?? 'Картичка');
    $encoded = $data[$bulk ? 'image' : 'data'] ?? null;
    if (!is_string($to) || !filter_var($to, FILTER_VALIDATE_EMAIL) ||
        !is_string($name) || !is_string($subject) || !is_string($encoded) ||
        preg_match('/[\r\n]/', $name . $subject)) {
        mailError(400, 'Невалидни данни за изпращане.');
    }
    $image = base64_decode(preg_replace('#^data:image/png;base64,#i', '', $encoded), true);
    if ($image === false || !str_starts_with($image, "\x89PNG\r\n\x1a\n") ||
        !@getimagesizefromstring($image)) {
        mailError(400, 'Невалидно PNG изображение.');
    }

    require_once __DIR__ . '/PHPMailer/src/Exception.php';
    require_once __DIR__ . '/PHPMailer/src/PHPMailer.php';
    require_once __DIR__ . '/PHPMailer/src/SMTP.php';
    try {
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host = $host;
        $mail->SMTPAuth = true;
        $mail->Username = $user;
        $mail->Password = $password;
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port = 587;
        $mail->Timeout = 15;
        $mail->CharSet = 'UTF-8';
        $mail->setFrom($from);
        $mail->addAddress($to, $name);
        $mail->Subject = $subject;
        $mail->Body = $bulk ? "Здравей, $name! Виж прикачената картичка." : 'Вашата персонална картичка е приложена.';
        $mail->addStringAttachment($image, 'card.png', 'base64', 'image/png');
        $mail->send();
        echo json_encode(['ok' => true]);
    } catch (Throwable $e) {
        mailError(502, 'Пощенският сървър не прие картичката.');
    }
}
