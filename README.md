# Ara-Potona

Offline-first personal memory journal. Ionic React + TypeScript + Capacitor (Android) + SQLite.
See `PRD.md` and `ROADMAP.md`. Rules for contributors and agents: `AGENTS.md`.

## Commands

| Command                | What                                                 |
| ---------------------- | ---------------------------------------------------- |
| `npm run dev`          | Browser dev server (SQLite via jeep-sqlite/IndexedDB) |
| `npm test`             | Vitest (DB tests run on sql.js in Node)              |
| `npm run lint`         | ESLint + typecheck via `npm run typecheck`           |
| `npm run android`      | Build, sync and open Android Studio                  |
| `npm run android:sync` | Build and sync web assets into `android/`            |

Debug APK: `cd android && gradlew assembleDebug` → `android/app/build/outputs/apk/debug/`.

## Map tiles

The map uses OpenStreetMap tiles by default and caches every tile it shows (Cache API), so seen
areas work offline. OSM's tile policy forbids bulk prefetching: before release, set
`VITE_TILE_URL` (e.g. in `.env.production`) to a provider that allows offline downloads, since the
"keep this zone offline" button prefetches up to 250 tiles.

## Layout

```
src/
  app/            configuration (env), navigation, providers (Bootstrap: DB + migrations + theme)
  modules/<name>/ feature code: pages, stores, repositories (settings is the reference module)
  shared/         components, errors, i18n, types/models.ts, useZodForm
  infrastructure/ database (Db port, Capacitor + sql.js adapters, migrations), native.ts (plugins)
  theme/          variables.css (palette, light/dark), global.css (base component styles)
```

## Conventions

- Files: `PascalCase.tsx` for components/pages, `camelCase.ts` otherwise. Tests next to code: `*.test.ts`.
- Pages never touch SQL. Data goes through `modules/<name>/<name>Repository.ts`, which take a `Db`
  (default `getDb()`) so tests can pass an in-memory database. ESLint blocks importing the SQLite
  plugin outside `src/infrastructure/database`.
- Writes that touch several rows go through `transaction(db, fn)` (rollback on error).
- Schema: SQL `snake_case`, TS `camelCase`. Ids are UUIDs (`crypto.randomUUID()`). Technical
  timestamps `*_at` are ISO UTC. Life events use explicit `local_date` / `local_time` + `timezone`.
- Migrations: append to `migrations` in `src/infrastructure/database/migrations.ts`. Never edit a
  shipped one. Each runs in its own transaction.
- Errors: throw `AppError(code, message)`; report via `reportError`. Never put memory content in
  error messages or logs.
- UI strings: add keys to `src/shared/i18n.ts`, use `t('key')`.
- Permissions are requested at the moment a feature needs them (`src/infrastructure/native.ts`).

## Security

- Android: the database is encrypted with SQLCipher; the random passphrase lives in
  Keystore-backed storage and is never exported. Photos, videos and audio stay in the app's private
  storage, not encrypted. The browser build is not encrypted.
- PIN and recovery key: PBKDF2-SHA-256 hashes only. Five wrong tries start a doubling delay.
- Recovery: the key shown when the PIN is enabled sets a new PIN once and is then replaced.
  Without PIN and key there is no way in; reinstalling erases the data.
- The database passphrase cannot be derived from the PIN: backups (phase 9) must not rely on
  copying the encrypted database file to another phone.

## Release

Push a tag `vX.Y.Z`: GitHub Actions builds a signed APK and publishes it in GitHub Releases
(`.github/workflows/release.yml`). On the phone, Obtainium follows the repository URL and offers
each update.

Repository secrets: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`. Keep a copy of the
keystore and its password: without them no update can be installed over the existing app, and
uninstalling erases the data.
