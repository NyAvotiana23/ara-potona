# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Ara-Potona is in production: real users keep years of memories in it. The binding rules (data
safety, migrations, code and design conventions, release) live in `AGENTS.md`, imported here:

@AGENTS.md

Product intent: `PRODUCT.md`, `PRD.md`; visual system: `DESIGN.md`; planned phases: `ROADMAP.md`.

## Commands

```bash
npm run dev                      # browser dev server (SQLite via jeep-sqlite, persisted to IndexedDB, not encrypted)
npm test                         # Vitest, Node env, DB on sql.js in memory
npx vitest run src/infrastructure/database/database.test.ts   # one file
npx vitest run -t "rolls back"   # tests whose name matches
npm run check                    # lint + typecheck + test (what CI runs before building)
npm run lint                     # ESLint only (README says it also typechecks: it does not)
npm run typecheck                # tsc -b
npm run build                    # tsc -b && vite build
npm run android:sync             # build + cap sync android
cd android && ./gradlew assembleDebug   # debug APK in android/app/build/outputs/apk/debug/
```

`postinstall` copies `sql-wasm.wasm` into `public/assets/` (needed by the browser build). Import
alias: `@/` = `src/`. Tests only match `src/**/*.test.ts`, so React components have no tests;
coverage is repositories, migrations and export/import.

## Architecture that spans several files

- **Startup** (`src/app/providers/Bootstrap.tsx`): open SQLite (`capacitorDb.ts`, SQLCipher on
  Android, key in secure storage) → `migrate()` → `setDb()` → seed system categories. Then,
  non-blocking: media folders, notification channel, core quotes, catch-up of missed daily
  reviews. The app renders only after this; failure shows an error state.
- **Db port** (`src/infrastructure/database/db.ts`): minimal `execute/run/query` interface with two
  adapters (`capacitorDb.ts` for the app, `sqljsDb.ts` for tests). `transaction()` serialises all
  transactions through one global promise queue on the single connection; `persist()` flushes the
  web adapter after commit.
- **Reactivity** (`src/shared/useQuery.ts`): no cache layer. `invalidate()` bumps a global zustand
  revision and every mounted `useQuery` refetches (Ionic keeps tab pages mounted). Previous data
  stays on screen during refetch.
- **Notifications** (`src/app/navigation/NotificationRouter.tsx` +
  `modules/settings/dailyNotifications.ts`): local notifications are re-planned from the DB after
  every `invalidate()` and on every app resume (clock/timezone/day may have changed); tapping one
  routes to the screen it points to.
- **Routing**: all routes declared in `src/App.tsx` (react-router v6 under Ionic).
- **Media**: files live in app private storage; DB rows hold paths. Repositories return paths to
  delete, pages call `deleteFiles` only after commit. Large files are chunked (`media.ts`) or
  streamed natively (`DeviceSavePlugin.java`).
- **Export / backup** (`modules/settings/exportData.ts`, `backup.ts`, `importData.ts`): the
  SQLCipher passphrase is device-bound and never exported, so backups must be data-level, never a
  copy of the encrypted DB file.
- **Map**: Leaflet + markercluster, OSM tiles cached via Cache API. `VITE_TILE_URL` overrides the
  tile provider (OSM forbids the bulk prefetch the "keep offline" button does).
