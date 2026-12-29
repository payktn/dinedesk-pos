# DineDesk: Restaurant POS

A web system for restaurant ordering, kitchen tracking and payment, built as a university team project (team of 4, 2026).

**Stack:** MySQL 8, Node.js, Express

## Features
- Three roles (admin, cashier, kitchen) with role checks on the server
- Dine-in and pickup orders, a kitchen queue, cash and QR payment
- Menu, table, user and sales report management

## Database
8 tables, 4 triggers and 2 stored procedures. See [docs/ERD.md](docs/ERD.md).

- `sp_checkout` settles an order in one transaction, using row locking and rollback to block double or early payment
- Triggers copy the menu price into each order line, update table status and log price changes
- The app connects with a limited database account that cannot create or drop tables

![ER diagram](docs/ERD.png)

## My role
Project manager. I wrote the SQL with AI assistance, led scope decisions and ran test-fix-retest cycles. The web interface was built with AI assistance.

## Run it
1. In `sql/04_dinedesk_app_user.sql`, replace `CHANGE_ME_password` with your own password.
2. As the MySQL root user, run the four files in `sql/` in order.
3. Then:
```bash
cp .env.example .env    # set DB_PASS and SESSION_SECRET
npm install
npm start               # http://localhost:3000
```

Demo logins (local use only): `admin` / `admin1234`, `cashier` / `cashier1234`, `kitchen` / `kitchen1234`.

## Themes

The app has four optional looks. See [themes/](themes/) for screenshots and how to switch.

| Neon City | Fantasy Menu |
|---|---|
| ![Neon City](themes/screenshots/neon-city-cashier.jpg) | ![Fantasy Menu](themes/screenshots/fantasy-menu-cashier.jpg) |
| **Red Comic** | **Blue Glass** |
| ![Red Comic](themes/screenshots/red-comic-cashier.jpg) | ![Blue Glass](themes/screenshots/blue-glass-cashier.jpg) |
