# Local setup and deployment

## Requirements
Install Node.js 22 and PostgreSQL 16 or later. The optional Windows companion requires Rust and the Tauri Windows build prerequisites.

## Local development
1. Create a PostgreSQL database and a local database account.
2. Copy .env.example to apps/server/.env and set DATABASE_URL to your database connection string.
3. Run `npm install`, `npm run db:generate`, then `npm run db:deploy`.
4. Optionally run `npm run db:seed` for a sample weekday template. Seed only a fresh workspace.
5. Run `npm run dev` and open the Vite URL printed in the terminal.

The API listens on 127.0.0.1:3001. This implementation is a local single-user build. Google account sign-in and multi-user workspace isolation are not implemented. Do not expose it to the public internet.

## Telegram
Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in apps/server/.env. The worker runs with the API and checks reminders every 30 seconds. A bot must be able to message the configured chat. Keep the server running for delivery. Delivery retries use increasing delays. Telegram does not provide an exactly-once send guarantee if a process stops after sending and before recording delivery.

Restart DAYNEX after changing the environment file. In Settings, Notification channels shows the running server's configuration and offers a Telegram test. Pending deliveries may be sent when the worker resumes.

## Windows companion
When the DAYNEX server runs on your signed-in Windows desktop, it displays Windows notifications automatically. Run `npm run dev` from the project root and use Settings → Notification channels → Show test. No separate terminal or companion is required. The server must stay running. A server hosted elsewhere cannot show notifications on your Windows desktop through this mechanism.

The optional Tauri source in apps/desktop is a legacy companion prototype. The local Windows server handles notifications directly, so building the companion is unnecessary.

## Self-hosted deployment
A machine you control can run PostgreSQL and the Node worker without a mandatory hosting subscription. Electricity, hardware and internet connectivity still have costs. The worker must run continuously for Telegram while the laptop is off. This local-only build lacks account integration and is not ready for public deployment. No free cloud service is selected or guaranteed. Cloud free tiers may sleep, enforce quotas, or require billing activation.

## Tests
Use a disposable PostgreSQL database whose name ends in _test. Apply the migration to it, set DAYNEX_TEST_DATABASE_URL to its connection URL, and run `npm test`. The integration test creates persistent records in that database. Run `npm run build` for TypeScript and web production checks.
