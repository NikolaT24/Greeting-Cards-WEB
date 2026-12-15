<?php
declare(strict_types=1);

use PHPMailer\PHPMailer\PHPMailer;

function mailError(int $status, string $message): never
{
    http_response_code($status);
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

// Both endpoints produce the same message. Construct it separately from SMTP
// transport so attachment and header checks can run without sending anything.
function cardMessage(array $data, bool $bulk, string $from): PHPMailer
{
    $to = $data[$bulk ? 'email' : 'to'] ?? null;
    $name = $bulk ? ($data['name'] ?? null) : '';
    $subject = $bulk ? 'Картичка за теб' : ($data['subject'] ?? 'Картичка');
    $encoded = $data[$bulk ? 'image' : 'data'] ?? null;
    if (!is_string($to) || !filter_var($to, FILTER_VALIDATE_EMAIL)
        || !is_string($name) || ($bulk && trim($name) === '')
        || !is_string($subject) || !is_string($encoded)
        || preg_match('/[\r\n\x00]/', $name . $subject)) {
        throw new InvalidArgumentException('Невалидни данни за изпращане.');
    }

    $image = base64_decode(preg_replace('#^data:image/png;base64,#i', '', $encoded), true);
    if ($image === false || !str_starts_with($image, "\x89PNG\r\n\x1a\n")
        || !str_ends_with($image, "\0\0\0\0IEND\xaeB\x60\x82")
        || !@getimagesizefromstring($image)) {
        throw new InvalidArgumentException('Невалидно PNG изображение.');
    }

    $mail = new PHPMailer(true);
    $mail->isSMTP();
    $mail->CharSet = 'UTF-8';
    $mail->setFrom($from);
    $mail->addAddress($to, $name);
    $mail->Subject = $subject;
    $mail->Body = $bulk ? "Здравей, $name! Виж прикачената картичка." : 'Вашата персонална картичка е приложена.';
    $mail->addStringAttachment($image, 'card.png', 'base64', 'image/png');
    return $mail;
}

function deliverCard(bool $bulk): void
{
    header('Content-Type: application/json; charset=utf-8');
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        mailError(405, 'Използвайте POST.');
    }

    $host = getenv('CARD_SMTP_HOST');
    $user = getenv('CARD_SMTP_USER');
    $password = getenv('CARD_SMTP_PASSWORD');
    $from = getenv('CARD_SMTP_FROM');
    if (getenv('CARD_MAIL_ENABLED') !== '1' || !$host || !$user || !$password
        || !filter_var($from, FILTER_VALIDATE_EMAIL) || !extension_loaded('openssl')) {
        mailError(503, 'Изпращането по имейл не е конфигурирано.');
    }

    $autoload = dirname(__DIR__) . '/vendor/autoload.php';
    if (!is_file($autoload)) {
        mailError(503, 'Модулът за изпращане по имейл не е инсталиран.');
    }
    require_once $autoload;

    $body = file_get_contents('php://input', false, null, 0, 8_000_001);
    if ($body === false || strlen($body) > 8_000_000) {
        mailError(413, 'Картичката е твърде голяма.');
    }
    $data = json_decode($body, true);
    if (!is_array($data)) {
        mailError(400, 'Невалидна JSON заявка.');
    }

    try {
        $mail = cardMessage($data, $bulk, $from);
        $mail->Host = $host;
        $mail->SMTPAuth = true;
        $mail->Username = $user;
        $mail->Password = $password;
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port = 587;
        $mail->Timeout = 15;
        $mail->send();
        echo json_encode(['ok' => true]);
    } catch (InvalidArgumentException $error) {
        mailError(400, $error->getMessage());
    } catch (Throwable $error) {
        mailError(502, 'Пощенският сървър не прие картичката.');
    }
}
