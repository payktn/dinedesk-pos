# DineDesk: Restaurant POS

A web system that takes a restaurant order from the table, to the kitchen, to payment.

**MySQL 8 · Node.js · Express** | University team project, team of 4, 2026

![Cashier screen with an open order; payment is locked until the food is served](docs/screenshots/cashier.jpg)

[Why](#why-dinedesk) · [How it works](#how-it-works) · [Database](#database) · [Run it](#run-it) · [Themes](#themes) · [Limits](#known-limits)

## Why DineDesk?

A busy restaurant has to keep the cashier, the kitchen and the bill in step.

| Problem | What DineDesk does |
|---|---|
| An order gets paid twice | The order row is locked during payment, and a paid order is refused |
| Guests are charged before the food arrives | Payment stays locked until every item is marked served |
| A menu price changes while guests are eating | Each order line keeps the price from the moment it was ordered |
| Staff change things outside their job | The server checks the user's role on every request |
| Nobody knows who changed a price | Every price change is written to an audit table |

## Features

- **Cashier:** dine-in and pickup orders, cash or QR payment, tips and discounts
- **Kitchen:** a live queue, oldest order first, refreshed every 5 seconds
- **Admin:** menu, tables, staff accounts and a daily sales summary

## How it works

```mermaid
flowchart LR
    A[Cashier creates order] --> B[Kitchen queue]
    B --> C[New] --> D[Preparing] --> E[Ready] --> F[Served]
    F --> G{All items served?}
    G -- yes --> H[sp_checkout]
    H --> I[Payment saved<br>Order paid<br>Table freed]
```

### What happens at payment

The payment runs inside one stored procedure, `sp_checkout`, as a single transaction.

1. Lock the order row (`SELECT ... FOR UPDATE`).
2. Refuse it if the order is missing, already paid, empty or not fully served.
3. Check the tip, discount, payment method and cash received.
4. Save the payment, mark the order paid and free the table.
5. If a database error happens, roll everything back.

## Screenshots

| Log in | Kitchen |
|---|---|
| ![Log in page](docs/screenshots/login.jpg) | ![Kitchen queue](docs/screenshots/kitchen.jpg) |

![Admin page with the daily sales summary and menu](docs/screenshots/admin.jpg)

## Database

8 tables, 4 triggers and 2 stored procedures. See the [full ER diagram](docs/ERD.md).

![ER diagram](docs/ERD.png)

<details>
<summary><b>Triggers and stored procedures</b></summary>

| Name | What it does |
|---|---|
| `trg_order_items_before_insert` | Copies the menu price into the order line and blocks changes to paid orders |
| `trg_orders_after_insert` | Marks the table occupied for a dine-in order |
| `trg_orders_after_delete` | Frees the table when an order is cancelled |
| `trg_menu_price_audit` | Records the old and new price |
| `sp_checkout` | Settles an order in one transaction |
| `sp_sales_summary` | Builds the daily sales summary for the admin |

</details>

<details>
<summary><b>Roles and permissions</b></summary>

| Area | Admin | Cashier | Kitchen |
|---|---|---|---|
| Menu | read and write | read | read |
| Tables | read and write | read | none |
| Orders | read and write | read and write | none |
| Kitchen queue | read and write | none | read and write |
| Staff accounts | read and write | none | none |
| Reports | read | none | none |

</details>

<details>
<summary><b>Security</b></summary>

- Passwords are stored as bcrypt hashes.
- The app connects with a limited database account that cannot create or drop tables.
- Database errors are logged on the server. The browser gets a short, safe message.
- Secrets live in `.env`, which is not committed.

</details>

## Run it

You need Node.js and MySQL 8.

1. In `sql/04_dinedesk_app_user.sql`, replace `CHANGE_ME_password` with your own password.
2. As the MySQL root user, run the four files in [`sql/`](sql/) in order.
3. Then:

```bash
cp .env.example .env    # set DB_PASS and SESSION_SECRET
npm install
npm start
```

4. Open `http://localhost:3000`.

Demo logins, for local use only: `admin` / `admin1234`, `cashier` / `cashier1234`, `kitchen` / `kitchen1234`.

## Themes

Four optional looks. See [themes/](themes/) to switch.

| Neon City | Fantasy Menu |
|---|---|
| ![Neon City](themes/screenshots/neon-city-cashier.jpg) | ![Fantasy Menu](themes/screenshots/fantasy-menu-cashier.jpg) |
| **Red Comic** | **Blue Glass** |
| ![Red Comic](themes/screenshots/red-comic-cashier.jpg) | ![Blue Glass](themes/screenshots/blue-glass-cashier.jpg) |

## Known limits

- It is built to run on your own computer, not as a public website.
- Restarting the server logs everyone out, because sessions are kept in memory.
- There is no automated test suite. We tested by hand.
- QR payment shows an uploaded QR image. It does not confirm the payment with a bank.

## Folders

| Folder | Why it exists |
|---|---|
| `controllers/`, `routes/` | Routes decide who may call what; controllers do the work |
| `middleware/` | Login, role checks and safe error messages in one place |
| `pages/`, `public/` | Pages that need a login are kept apart from public files |
| `sql/` | The database, built in order from empty |
| `themes/` | Optional looks that replace files in `public/` |
