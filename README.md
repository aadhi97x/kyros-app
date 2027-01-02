# Kyros — mobile app

The member (parent / adult player) and coach experiences for Kyros, the football club and academy platform. Expo + React Native + TypeScript, expo-router for navigation, React Query for server state.

The API lives in the [`kyros-web`](https://github.com/aadhi97x/kyros-web) repository — run that first.

---

## Quick start

```bash
npm install
```

```bash
cp .env.example .env
```

Set `EXPO_PUBLIC_API_URL` for where your device can reach the API:

| Target | URL |
|---|---|
| iOS simulator | `http://localhost:3000` |
| Android emulator | `http://10.0.2.2:3000` |
| Physical device | `http://<your-lan-ip>:3000` |

```bash
npx expo start
```

Check your setup with `npm run verify`. The tests need neither a device nor the API.

Sign in with a seeded account (see the kyros-web seed output). Password: `kyros-dev-2026`.

- **9800000010** is a parent of two; one child still needs permission
- **9800000011** is an adult who pays per session
- **9800000003** is a coach, **9800000001** the owner of the same club

---

## How it is put together

**The app shows; the server decides.** Joining a club depends on that club's settings, so `app/join/[clubId].tsx` asks `GET /api/v1/enrollment` which step comes next and shows that one. It never works out the next screen by itself.

```
app/
  (auth)/          signing in and up
  (member)/        home, clubs, turf, messages, family
  (coach)/         today, schedule, batches, messages, more
  club, turf       open to everybody, so that links can be shared
  join, demo       joining a club, step by step
  pay, payments    paying, and receipts
  membership       pause, change package, leave
  consent, player  a parent's permission; a player's page
  session, squad   attendance; a player as the coach sees them
  thread, news, account
src/
  api/             requests, token refresh, useGet and useAction
  offline/         the attendance queue, see below
  state/           who is signed in
  ui/              colours, words, shared pieces
```

`useGet(path, { keep: true })` keeps the last answer on the phone and shows it when there is no signal.

## API types

`src/api/contract.ts` is a copy of `src/contract/index.ts` in kyros-web, and every type in `src/api/types.ts` comes from it. After changing the contract there, run this with both repositories side by side:

```bash
npm run contract:sync
```

If the change breaks a screen, `npm run typecheck` says where. Set `KYROS_WEB_DIR` if kyros-web is not at `../kyros-web`.

CI checks that the copy is current only when the repository has a `KYROS_WEB_READ_TOKEN` secret: a fine-grained GitHub token with read-only access to the contents of kyros-web.

## The offline attendance queue

Spec 4.3: attendance must work with no connectivity, because Indian ground conditions demand it. The design assumption in `src/offline/attendance-queue.ts` is that the coach's phone has **no usable connection for the entire session** and gets one on the drive home:

1. Every tap writes to AsyncStorage and returns. Nothing a coach does on the pitch waits on the network.
2. Each mark carries a `clientMutationId` (idempotency key) and `recordedAtDevice` (when the tap happened, not when it synced).
3. `flush()` posts the queue per session; the server's `acknowledgedMutationIds` says exactly which items to drop — **including rejected ones**, so a mark that can never succeed cannot block the queue forever. Refused marks stay on the Today screen until the coach has read why.
4. Re-marking a player replaces the queued entry with a *new* mutation id: a correction is a new mutation, and reusing the old id would let the server dedupe it away as a replay.

The flush runs on app start, on a 60-second timer while the app is open, and after every tap. Flushes are serialised so a manual and an automatic one cannot double-post — though even if they did, the server would dedupe.

## In a browser

`npm run build:web` builds the app into `../kyros-web/public/app`, and the site serves it at `/app`. That is how people with an iPhone use it until there is an App Store release.

## Building an APK

`npm run apk` builds a signed APK on your own machine, with no Expo account. It needs JDK 17 and an Android SDK whose licences are accepted; Gradle downloads the rest, so the first build takes a while.

| Variable | Value |
|---|---|
| `EXPO_PUBLIC_API_URL` | `https://` address of the API, built into the app |
| `KYROS_APK_ABIS` | optional; `arm64-v8a` makes a smaller APK for current phones only |
| `KYROS_KEYSTORE_DIR` | private folder outside the repository for the signing key, made on first use |

The result is `dist/kyros.apk`. **Back up the key folder.** Android only installs an update over an existing app when both are signed with the same key.

## Security notes

- Tokens live in the platform keystore (`expo-secure-store`), not AsyncStorage. The in-memory cache exists because the Android keystore round trip is genuinely slow.
- Refresh tokens rotate on every use; the client deduplicates concurrent refreshes because the server treats reuse of a rotated token as a compromise and kills the whole session family.
- **Nothing secret goes in `EXPO_PUBLIC_*`** — those values are baked into the JS bundle and readable by anyone with the APK. The Razorpay *key id* is publishable; the key secret stays on the server, always.
- `EXPO_PUBLIC_DEV_TOOLS=true` enables OTP auto-fill from the dev-mode API. It must be `false` in any build that ships.

## Known advisories

`npm audit` still reports packages that Expo SDK 52 pins. Moving to a newer Expo SDK is the fix. Until then, none of them handles data from outside in the running app:

| Package | Severity | Why it stays |
|---|---|---|
| `tar` | critical | Used by the Expo command line to unpack templates and its cache on a developer's machine. The patched major version dropped the default export Expo calls. |
| `decode-uri-component` | high | Comes with `query-string`. `expo-router` only calls `stringify`, which never decodes. |
| `image-size` | high | Used by the bundler on the images in this repository. |
| `parse5` (through `jsdom`) | high | Used by the test runner only. |
| `glob`, `minimatch`, `uuid` | moderate | Used by the Expo build tools only. |

Other packages in the report are listed because they depend on one of these.

## Scripts

| Command | What it does |
|---|---|
| `npx expo start` | Development server (press `a` / `i` / `w` for a target) |
| `npm run verify` | Typecheck + lint + tests |
| `npm run build:web` | Build the app for the browser into kyros-web |
| `npm run contract:sync` | Copy the API contract from kyros-web |
| `npm run contract:check` | Fail if that copy is out of date |
| `npx expo prebuild` | Generate native projects (`android/`, `ios/` are git-ignored; regenerate, don't commit) |
