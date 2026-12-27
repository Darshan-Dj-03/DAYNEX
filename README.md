# DAYNEX

Your Day. Your Progress. Your Rules.

A desktop-first personal planner with a React Flow mind map, dated schedule snapshots, reusable templates, tasks, focus sessions, quests, rewards and analytics.

## Run locally

1. Install Node.js 22 and PostgreSQL 16 or later.
2. Create a local PostgreSQL database. Copy `.env.example` to `apps/server/.env` and set `DATABASE_URL` to its connection URL.
3. Run `npm install`.
4. Run `npm run db:generate` and `npm run db:deploy`.
5. Optionally run `npm run db:seed` on a fresh workspace for a sample schedule.
6. Run `npm run dev` and open the Vite URL printed in the terminal.

For a production-style local build, run `npm run build` followed by `npm start`. Open http://127.0.0.1:3001. The API and built website run together.

## Implemented

- Daily map with draggable free layout, automatic arrangement, connections, activity editing and compact list
- Expandable week, independent day copies, templates, weekday assignments and holidays
- Tasks with due dates, reminders, recurrence, tags and activity links
- Timestamp-based focus timer, session history, presets and notes
- XP ledger, claimable quests, achievements and reward redemption
- Category time charts, activity heatmap and weekly comparisons
- PostgreSQL-backed notification events, Telegram worker and Windows tray companion source

## Current limits

This is a **local, single-user implementation**. Google sign-in and isolated authenticated workspaces are not implemented. Do not expose the local API to the public internet. The Windows companion has not been built or tested on Windows, and Telegram delivery needs a configured bot and a continuously running server. See [deployment](docs/DEPLOYMENT.md) for details.

## Verification

`npm run build` checks TypeScript and builds the web and API. Integration tests require a disposable migrated database whose name ends in `_test`. Set `DAYNEX_TEST_DATABASE_URL` and run `npm test`.

## Project files

```
apps/
  web/
    src/                 Planner, views, dialogs, templates and styles
    vite.config.ts       Vite and local API proxy
  server/
    src/                 REST API, data helpers, quests and worker
    prisma/
      schema.prisma      Relational model
      migrations/        Initial SQL migration
      seed.ts            Optional sample schedule
    test/                Integration workflows
  desktop/
    src-tauri/           Tauri tray companion and icons
    ui/                  Companion window
packages/
  shared/                Shared TypeScript contracts
docs/                    Deployment and schema notes
```

See [architecture](ARCHITECTURE.md) and [schema](docs/SCHEMA.md).
