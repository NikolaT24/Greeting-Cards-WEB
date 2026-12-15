# Greeting Cards

[![Build and tests](https://github.com/NikolaT24/Greeting-Cards-WEB/actions/workflows/verify.yml/badge.svg)](https://github.com/NikolaT24/Greeting-Cards-WEB/actions/workflows/verify.yml)

Design a greeting card in the browser, export a PNG or save the design as a reusable CSV. The bulk editor previews a personalized message for each recipient before asking for confirmation. The interface is in Bulgarian.

## Run locally

Install **Node.js 22+** with npm and **PHP CLI 8.2+**. From the repository root, run

```sh
npm ci
npm start
```

Open [the homepage](http://127.0.0.1:8080/). The start command copies the pinned browser libraries and their licences into `public/vendor/` and runs PHP on the loopback interface. After installation, the editor works offline. Accounts and SMTP are optional.

For a separate build or a different port, run

```sh
npm run build
php -S 127.0.0.1:8081 -t public
```

Only `public/` is the document root. The page URLs are unchanged. The application reads configuration from the PHP process environment.

## Try a card

1. Open [the editor](http://127.0.0.1:8080/create-card.html) and load [preset.csv](examples/preset.csv) with **Зареди дизайн от CSV**.
2. Drag a sticker or select it and use the arrow keys. Hold Shift to move ten pixels. Delete removes the selected sticker.
3. Choose **Запиши** to download a PNG or **Запази CSV** to save an editable design. The editor understands the original image paths in earlier presets.

| Example | Page | Expected behavior |
| --- | --- | --- |
| [One design](examples/preset.csv) | [Editor](http://127.0.0.1:8080/create-card.html) | Restores a 560 × 422 card with three stickers |
| [Five designs](examples/designs.csv) | [Editor](http://127.0.0.1:8080/create-card.html) | Validates all rows and asks for confirmation before submitting a batch |
| [Seven recipients](examples/recipients.csv) | [Bulk preview](http://127.0.0.1:8080/bulk_send.html) | Shows two pages of recipients, three templates and an individual preview for each card |

Use UTF-8 and comma-separated fields. A recipient file starts with `име,имейл,пожелание`. Quote messages containing commas and limit each greeting to 200 characters. The examples use reserved addresses. Keep personal contact lists and exported presets outside the repository.

## Repository layout

| Directory | Contents |
| --- | --- |
| [public](public/) | Pages and PHP endpoints, plus [JavaScript](public/js/), [styles](public/css/) and [images](public/img/) grouped by purpose |
| [src](src/) | Shared account, database and mail handling |
| [database](database/) | MySQL and MariaDB account schema |
| [examples](examples/) | Importable designs and recipient lists |
| [resources/artwork](resources/artwork/) | Original artwork outside the active site |
| [scripts](scripts/) | Browser dependency build |
| [tests](tests/) | Syntax, HTTP, CSV, browser, mail and account checks |

## Optional services

### Email delivery

Delivery is off by default. Run `composer install --no-dev` to install the pinned PHPMailer dependency. PHP OpenSSL and an authenticated STARTTLS server on port 587 are required.

Configure `CARD_SMTP_HOST`, `CARD_SMTP_USER`, `CARD_SMTP_PASSWORD` and `CARD_SMTP_FROM` in the server environment. Set `CARD_MAIL_ENABLED=1` only when testing with a controlled mailbox. Restart the server after changing environment variables.

The editor and recipient list share the [mail handler](src/card_mail.php). If a batch stops, check the last attempted address and remove confirmed rows before retrying. Keep the application local. The account feature is independent of the delivery endpoints, which would need access controls and rate limits for public deployment.

### Accounts

Install PHP mysqli and set up an empty MySQL or MariaDB database. Replace `LOCAL_USER` with your local database user.

```sh
mysql -u LOCAL_USER -p -e 'CREATE DATABASE IF NOT EXISTS user_auth CHARACTER SET utf8mb4'
mysql -u LOCAL_USER -p user_auth < database/schema.sql
```

Set `CARD_DB_USER` and `CARD_DB_PASSWORD`. The [connection defaults](src/config.php) are `CARD_DB_HOST=127.0.0.1`, `CARD_DB_PORT=3306` and `CARD_DB_NAME=user_auth`. Start PHP with these settings, then open [registration](http://127.0.0.1:8080/register.php) or [login](http://127.0.0.1:8080/login.php).

## Verification

Run the following after `npm ci`. The browser tests use Chromium and a temporary PHP server. They decode the downloaded PNG, reload a saved preset, exercise mobile navigation and simulate a partially completed batch. SMTP stays disabled.

```sh
npm test
npx playwright install chromium --only-shell
npm run test:browser
```

If Chromium is already installed, set `CHROMIUM_PATH` to its executable to skip the browser download. For additional service checks, run the following separately.

- `php tests/mail.php` after Composer installation checks message headers and PNG attachments in memory.
- `npm run test:accounts` requires a separate local database named `greeting_cards_test` with the account variables above. Give the test user permission to create tables, select, insert and delete rows in that database. The test removes its own account on completion.

[GitHub Actions](.github/workflows/verify.yml) runs both suites on pushes and pull requests with a disposable MariaDB service.
