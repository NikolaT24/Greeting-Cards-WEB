# Greeting Cards

A browser-based editor for designing greeting cards, exporting PNGs and previewing personalized cards from a recipient list. The interface is in Bulgarian. The editor and preview work without a database or mail account.

## Run locally

Use PHP 8.1 or later with the CLI installed. From the repository root, start the development server on the loopback interface.

```sh
php -S 127.0.0.1:8080
```

Open [the homepage](http://127.0.0.1:8080/) or go straight to [the editor](http://127.0.0.1:8080/create-card.html). The browser needs internet access to load Papa Parse, dom-to-image-more and html2canvas from their CDNs.

1. Add a message, choose a decoration and drag a sticker into place.
2. Select **Запиши** (Save) to download a PNG.
3. Select **Запази CSV** (Save CSV) to export `card-preset.csv`. Reload that file to restore the design, including sticker positions.

## Choose the right CSV format

| Input | Where to use it | What happens |
| --- | --- | --- |
| [Design preset](js/card_builder.js) | Card editor | A single row restores the design. Multiple rows require valid recipient emails and a confirmation before sending. |
| [Recipient list](js/bulk_send.js) | [Bulk preview](http://127.0.0.1:8080/bulk_send.html) | The browser validates the rows, shows a preview table and lets you choose a template. |

Use UTF-8 for recipient lists. Include the three headers below and at least one complete row. Quote messages containing commas and keep each message within the 200-character limit.

```csv
име,имейл,пожелание
Alex,alex@example.org,"Happy birthday, Alex!"
Sam,sam@example.org,Best wishes!
```

If a batch stops on an error, the interface shows how many submissions the server confirmed. Check the last attempted recipient before retrying and remove confirmed rows to avoid duplicates.

## Optional services

Keep the server bound to localhost. The account forms run independently of delivery. Both sending endpoints would need access controls and rate limits before public use.

Set configuration in the PHP process environment. Keep secrets outside the repository and web root. The application does not load `.env` files.

**Email** is disabled by default. [The shared mail handler](card_mail.php) uses bundled PHPMailer classes and requires PHP OpenSSL and an authenticated STARTTLS server on port 587. Set `CARD_SMTP_HOST`, `CARD_SMTP_USER`, `CARD_SMTP_PASSWORD` and `CARD_SMTP_FROM`. Use fresh credentials and enable `CARD_MAIL_ENABLED=1` only for local testing with a controlled mailbox.

**Accounts** require MySQL or MariaDB, PHP mysqli and mysqlnd. Import [the schema](create_users_table.sql) into a local development instance.

```sh
mysql -u YOUR_LOCAL_USER -p < create_users_table.sql
```

For [registration](register.php) and [login](login.php), set `CARD_DB_USER` and `CARD_DB_PASSWORD`. [The database configuration](config.php) defaults to `127.0.0.1` for `CARD_DB_HOST` and `user_auth` for `CARD_DB_NAME`.

## Tests

With Node.js 20+ and PHP on your path, run from the repository root.

```sh
node tests/check.mjs
```

[The checks](tests/check.mjs) cover PHP and JavaScript syntax, local assets, form controls, recipient validation and both mail endpoints. They verify that disabled delivery returns HTTP 503 for POST requests. The suite needs neither a live mail server nor a database.
