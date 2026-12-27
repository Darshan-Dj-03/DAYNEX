# DAYNEX architecture

## Structure
- apps/web: React, Vite, Tailwind, Motion, React Flow and Recharts interface
- apps/server: Express REST API, Prisma persistence and notification worker
- apps/desktop: Tauri Windows tray companion
- packages/shared: shared TypeScript contracts
- docs: architecture and deployment notes

## Data model
Users own preferences, dated schedule days and template snapshots. Nodes belong to a day or template and may reference a parent. Tasks, reminders and focus sessions belong to a user. XP transactions have unique source identifiers. Achievements, rewards and redemptions track progress. Notification events have independent Telegram and desktop deliveries with unique event/channel keys.

## Notifications
The server worker evaluates due reminders using the user's time zone and creates stable event IDs. Telegram delivery runs on the server. The desktop companion polls for its pending events and acknowledges displayed toasts. Retries use delivery state. The worker must be running for remote delivery.

## Deployment
Local development uses Node.js and PostgreSQL. Self-hosting on a machine you control has no mandatory service fees but requires electricity and connectivity. An always-on machine is needed for Telegram when the laptop is off. Free cloud plans can have sleep, quota and billing restrictions; no cloud provider is selected or required. Google sign-in requires a Firebase project for authentication only.
