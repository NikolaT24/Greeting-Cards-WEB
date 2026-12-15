<?php
declare(strict_types=1);

require_once __DIR__ . '/../vendor/autoload.php';
require_once __DIR__ . '/../src/card_mail.php';

$from = 'sender@example.org';
$to = 'reader@example.org';
$bytes = file_get_contents(__DIR__ . '/../public/img/stickers/stk-heart.png');
$encoded = base64_encode($bytes);
$single = ['to' => $to, 'subject' => 'Пожелание', 'data' => $encoded];
$bulk = ['email' => $to, 'name' => 'Алекс', 'image' => 'data:image/png;base64,' . $encoded];

foreach ([$single, $bulk] as $i => $request) {
    $message = cardMessage($request, (bool) $i, $from);
    // preSend prepares a MIME message without connecting to any mail server.
    $message->preSend();
    $mime = $message->getSentMIMEMessage();
    if ($message->getToAddresses()[0][0] !== $to || $message->getAttachments()[0][0] !== $bytes
        || !str_contains($mime, 'image/png') || !str_contains($mime, 'card.png')) {
        throw new RuntimeException('Unexpected recipient or PNG attachment.');
    }
}
foreach ([
    ['data' => 'invalid base64'] + $single,
    ['data' => base64_encode(substr($bytes, 0, 50))] + $single,
    ['subject' => "Broken\nsubject"] + $single,
    ['to' => 'missing-domain'] + $single,
    ['name' => "Broken\rname"] + $bulk,
    ['name' => []] + $bulk,
] as $bad) {
    try {
        cardMessage($bad, isset($bad['email']), $from);
        throw new RuntimeException('Invalid message accepted.');
    } catch (InvalidArgumentException $expected) {
        continue;
    }
}
echo "Both message formats and invalid inputs passed without SMTP.\n";
