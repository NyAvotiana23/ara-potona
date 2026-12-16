# AGENTS.md — rules for anyone (human or agent) changing Ara-Potona

Ara-Potona is **in production**: real people install signed APKs from GitHub Releases and keep
years of memories in them. Every change must keep their data safe and let an existing install
update in place. Read this file, then `README.md`, `PRODUCT.md` and `DESIGN.md`, before touching
code.

## 1. What the product is

- A private, offline personal journal for Android: memories (text, photos, videos, voice notes),
  places on a map, tasks, daily reviews, quotes, reminders.
- Local-first and offline-first. No account, no server, no analytics, no automatic upload.
  The only network uses are map tiles and the voice transcription model, downloaded once and only
  when the user asks for it.
- French first, tutoiement, warm and never guilt-inducing. Empty states invite, they never scold.
- The user's content carries the colour; the interface stays calm (see `DESIGN.md`).

## 2. Stack and layout

Ionic React 9 + TypeScript (strict) + Capacitor 8 (Android only) + SQLite
(`@capacitor-community/sqlite`, SQLCipher on device; sql.js in tests). Vite, Vitest, ESLint,
Prettier.

```
src/
  app/            env, navigation (NotificationRouter), providers (Bootstrap)
  modules/<name>/ pages, components and <name>Repository.ts per feature
  shared/         generic components (MonthCalendar, MediaImage, Avatar…), i18n, dates, types
  infrastructure/ database (Db port, adapters, migrations), media.ts, native.ts (plugins)
  theme/          variables.css (tokens), global.css (all component styles)
android/          native project; custom code in app/src/main/java/mg/arapotona/app/
```

## 3. Non-negotiable rules (production data)

1. **Migrations are append-only.** Add a new entry at the end of `migrations` in
   `src/infrastructure/database/migrations.ts`. Never edit or reorder a shipped one. Each runs in
   its own transaction. SQLite cannot alter a CHECK constraint: rebuild the table (create
   `x_v2`, copy, drop, rename, recreate indexes) as migration 2 does for `media`.
2. **Every migration gets a test** that starts from the previous schema with data in it and
   proves the data survives (see `database.test.ts`).
3. **Never break an update in place**: keep `appId`, the signing keystore and the SQLCipher
   passphrase flow unchanged. A lost keystore means users must uninstall, which erases their data.
4. **Never delete user files except on an explicit user action**, and only after the database
   commit succeeded (repositories return the paths to delete; pages call `deleteFiles` after).
5. **No memory content in logs, errors or notifications on the lock screen.** Use
   `AppError(code, message)` + `reportError`. Notification bodies stay generic.
6. **Data leaving private storage asks for the PIN** when a PIN is set: the full export always
   (`usePinGuard(true)`), saving to the gallery only if the user enabled it in Security.
7. **Permissions are asked at the moment a feature needs them**, never at launch.

## 4. Code rules

- Pages never write SQL. Data goes through `modules/<name>/<name>Repository.ts`, which takes a
  `Db` (default `getDb()`) so tests pass an in-memory database. The ESLint config blocks importing
  the SQLite plugin outside `src/infrastructure/database`.
- Writes touching several rows go through `transaction(db, fn)`. After a write, call
  `invalidate()` so mounted queries (`useQuery`) reload and notifications are re-planned.
- SQL `snake_case`, TypeScript `camelCase`. Ids are `crypto.randomUUID()`. Technical timestamps
  `*_at` are ISO UTC; life events use `local_date` 'YYYY-MM-DD' + `local_time` 'HH:mm' +
  `timezone`, so history never shifts with the phone's timezone.
- Native plugins are wrapped in `src/infrastructure/native.ts` and degrade gracefully (return
  null / false instead of throwing on denial). Custom native code lives in `android/app/src/main/
  java/mg/arapotona/app/` and is registered in `MainActivity` (e.g. `DeviceSavePlugin`).
- Large files never cross the JS bridge whole: write videos in chunks (`media.ts`), stream zips
  natively (`DeviceSavePlugin.exportZip` / `importZip`).
- The export zip carries `donnees.json` (every table, see `modules/settings/backup.ts`) and
  `sommes.json` (SHA-256 of each entry). A new table or column with user data must be added to
  `BACKUP_TABLES` and to the export, or it will not survive a change of phone.
- UI strings: add a key to `src/shared/i18n.ts`, use `t('key')` / `tp('key', n)`. No hard-coded
  French in components.
- Reuse before writing: `MonthCalendar`, `PlacePicker` (+ `usePickedPlace`), `MediaThumb`,
  `MediaVideo`, `useSaveToDevice`, `usePinGuard`, `AppLink`, `EmptyState`, `PageLayout`.
- Keep it small: no abstraction with one implementation, no config for a value that never
  changes, no new dependency for what a few lines do. A deliberate shortcut with a known limit
  gets a `ponytail:` comment naming the limit and the upgrade path.
- Files: `PascalCase.tsx` for components, `camelCase.ts` otherwise, tests next to code as
  `*.test.ts`. Comments explain *why*, not what.

## 5. Design rules (summary of `DESIGN.md`)

- Neutral warm-grey chrome, **one ink accent** (`--ap-ink`) for every action, selection, focus
  and progress. No second accent, no gradients, no glows, no glassmorphism.
- Category colours appear only on content that represents a memory or a category. Categories are
  outline Ionicons on a tinted circle, never emoji.
- One font (Figtree Variable), weight 600 for hierarchy, sentence case, no uppercase tracked
  labels. Tabular numerals for times, counts and durations.
- 44 px minimum touch targets, 16 px gutters, 4 px grid. Light and dark both first-class (shadows
  off in dark). Motion is short (150/220 ms, `--ap-ease`) and respects reduced motion.
- Dashed 1 px border means "add something here". Use the existing tokens in `variables.css` and
  existing classes in `global.css` before adding new ones.
- Copy: warm, short, tutoiement, sentence case; explain what happens to the user's data.

## 6. Before you hand over a change

```bash
npm run check       # ESLint + tsc -b + Vitest (repositories, migrations, export)
npm run build       # production bundle
npx cap sync android && (cd android && ./gradlew assembleDebug)   # when native code changed
```

Check the UI on a phone-size viewport (390 × 844) in light and dark. Native features (gallery
save, export, notifications, video capture) only fully work on a device: say so when you could
not test them there.

## 7. Releasing

Push an annotated tag `git tag -a vX.Y.Z` (semver; bump minor for features, patch for fixes).
GitHub Actions lints, typechecks, tests, builds and signs the APK, then publishes it with its
SHA-256 (`.github/workflows/release.yml`). Users update through Obtainium. The tag message *is*
the release note: write it in French, for users: what is new, what changed, anything they should
do.
