# Greeting Cards

A browser-based card editor with PNG export, reusable CSV designs and an optional PHP email service. The interface is in Bulgarian. The editor works without a database or mail account.

## Run locally

Use PHP 8.1 or later with the CLI installed. Run this command from the repository root.

```sh
php -S 127.0.0.1:8080
```

Open [the homepage](http://127.0.0.1:8080/) or [the editor](http://127.0.0.1:8080/create-card.html). Choose a decoration, drag a sticker into place and select **Запиши** to download a PNG. **Запази CSV** exports a reusable design. Loading a single saved row restores the editor without sending mail. Multiple design rows require confirmation before sending.

The browser needs internet access to load Papa Parse, dom-to-image-more and html2canvas from their CDNs. PHP serves the bundled PHPMailer classes directly.

## Preview a recipient list

Open [the bulk preview](http://127.0.0.1:8080/bulk_send.html) and select a UTF-8 CSV with three columns. Quote messages containing commas. Use test data while exploring the preview.

```csv
име,имейл,пожелание
Alex,alex@example.org,"Happy birthday, Alex!"
Sam,sam@example.org,Best wishes!
```

Check the table and select a template. A failed submission stops the batch and displays how many messages the server accepted. To avoid duplicates, remove those rows before uploading the remaining recipients.

## Optional services

Set environment variables in the process running PHP. No secrets belong in the repository or the web root. The application does not automatically load a `.env` file.

- **Email.** Delivery is off by default. It requires PHP OpenSSL, a server supporting authenticated STARTTLS on port 587 and the variables `CARD_SMTP_HOST`, `CARD_SMTP_USER`, `CARD_SMTP_PASSWORD` and `CARD_SMTP_FROM`. Enable it with `CARD_MAIL_ENABLED=1` only for local testing with a controlled mailbox. Use new credentials, never credentials from repository history.
- **Accounts.** For the separate [registration](register.php) and [login](login.php) forms, use MySQL or MariaDB with PHP mysqli and mysqlnd. Import the schema into a local development instance with `mysql -u YOUR_LOCAL_USER -p < create_users_table.sql`. Set `CARD_DB_USER` and `CARD_DB_PASSWORD`. The defaults for `CARD_DB_HOST` and `CARD_DB_NAME` are `127.0.0.1` and `user_auth`.

Keep the development server bound to localhost. The account forms are independent of mail delivery. Public hosting would require access controls and rate limits on both sending endpoints.

## Checks

With Node.js 20+ and PHP on the command path, run the following from the repository root.

```sh
node tests/check.mjs
```

The checks lint PHP and JavaScript, resolve local assets and endpoints, validate recipient rows and verify that mail stays disabled without configuration. They use no external database or live mail server.
