# Hiru Calendar

A mobile calendar app for Hiru TV / Hiru FM (Sri Lanka). It shows Poya days and public, bank and mercantile holidays for each year. Later phases add events, program line-ups, reminders, Avurudu Nekath times, push notifications and widgets.

One React codebase ships to **Android** and **iOS** using [Capacitor](https://capacitorjs.com/). The full roadmap is in [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md).

> **Version 2 is in progress.** Phases 0–2 are done and the backend is live in AWS (Mumbai). Phase 3 (events, programs, notes, reminders, Avurudu, push) and Phase 4 (home screen widgets, see [docs/WIDGETS.md](docs/WIDGETS.md)) and the daily Lagna predictions are built; push needs Firebase and Apple keys. Phase 5 (release) has started: see [docs/PUBLISHING.md](docs/PUBLISHING.md), [docs/RELEASE.md](docs/RELEASE.md), [docs/STORE_LISTING.md](docs/STORE_LISTING.md) and the staff guide [docs/STAFF_GUIDE.md](docs/STAFF_GUIDE.md). The v1 app (2026 only) is kept for reference in [legacy/HiruCalendarApp](legacy/HiruCalendarApp).

<p align="center">
  <img src="SS%20HiruCalendarApp/Screenshot_20251218_130603.png" width="260" alt="v1: January 2026">
  <img src="SS%20HiruCalendarApp/Screenshot_20251218_130731.png" width="260" alt="v1: another month">
</p>

---

## Contents

- [Project structure](#project-structure)
- [App identity and versions](#app-identity-and-versions)
- [Requirements](#requirements)
- [Getting started](#getting-started)
- [Day-to-day development](#day-to-day-development)
- [Calendar content](#calendar-content)
- [Backend and admin panel (AWS)](#backend-and-admin-panel-aws)
- [Releasing to Google Play (Android)](#releasing-to-google-play-android)
- [Releasing to the App Store (iOS)](#releasing-to-the-app-store-ios)
- [Signing keys and secrets](#signing-keys-and-secrets)

---

## Project structure

```
.
├── README.md
├── docs/PROJECT_PLAN.md          Roadmap, architecture, task checklist
├── docs/RELEASE.md               QA checklist and store submission steps
├── docs/PUBLISHING.md            Step-by-step Play Store and App Store publishing
├── docs/STAFF_GUIDE.md           How Hiru staff update content in the admin panel
├── app/                          ★ The mobile app (React + Ionic + Capacitor)
│   ├── src/
│   │   ├── App.tsx               Tab bar and routes
│   │   ├── calendar/             Calendar screen, month grid, day sheet, month picker, year PDF
│   │   ├── content/              Content types, loader (bundled → cache → CDN), React hooks
│   │   ├── i18n/                 English, Sinhala and Tamil text, incl. month and weekday names
│   │   ├── settings/             Language, theme and text size (saved on the phone), first-launch language screen
│   │   ├── pages/                More (settings and about)
│   │   ├── components/           Shared pieces ("coming soon" page)
│   │   └── theme/                Hiru colours (light and dark)
│   ├── public/
│   │   ├── content/              Calendar data bundled in the app (works offline)
│   │   └── assets/               Hiru TV / Hiru FM logos, footer image
│   ├── capacitor.config.ts       App ID and name
│   ├── android/                  Native Android project (open in Android Studio)
│   └── ios/                      Native iOS project (open in Xcode on the Mac)
├── shared/content.ts             Content JSON types, shared by app, admin and backend
├── backend/                      AWS CDK stack, API Lambda, seed and user scripts
├── admin/                        Staff web panel (React + Mantine)
├── legacy/HiruCalendarApp/       v1 app (single HTML file), reference only
└── SS HiruCalendarApp/           v1 screenshots
```

## App identity and versions

| | Android | iOS |
|---|---|---|
| App name | Hiru Calendar | Hiru Calendar |
| App ID | `lk.hirutv.calendar` | `lk.hirutv.calendar` |
| Where it's set | `app/android/app/build.gradle` | Xcode → Signing & Capabilities |
| Version | `versionName` 2.0.0, `versionCode` 1 | set in Xcode before the first upload |
| Minimum OS | Android 8.0 (SDK 26) | iOS 15+ (Capacitor 9 default) |
| Target SDK | 37 | — |

**The app ID can never change after the first store upload.** The v1 IDs (`lk.hirutv.calendar2026`, `lk.hirutv.hirucalendar2026`) were never published and are retired.

## Requirements

**Windows PC (development and Android builds)**

- [Node.js](https://nodejs.org/) LTS (includes npm)
- [Android Studio](https://developer.android.com/studio). It includes the JDK that Gradle needs. The Android SDK alone is not enough to build.
- Git

**Mac (iOS builds only)**

- Xcode (latest)
- Node.js and Git
- An Apple Developer account

iOS dependencies use Swift Package Manager; CocoaPods is not needed.

## Getting started

```bash
git clone https://github.com/DathaCode/hiru-calendar-app.git
cd hiru-calendar-app/app
npm install
npm run dev          # opens the app in the browser
```

Native apps:

```bash
npm run android      # build, sync and open Android Studio
npm run ios          # build, sync and open Xcode (Mac only)
```

On Windows, syncing iOS fails at a "symlink" step. That's expected; run `npx cap sync ios` on the Mac.

## Day-to-day development

1. Run `npm run dev` in `app/` and use Chrome DevTools' phone mode. Most work happens here.
2. Test on a real Android phone with live reload: enable USB debugging, then `npx cap run android -l --external`.
3. Before committing: `npm run lint` and `npm run build`.
4. Commit and push. On the Mac: `git pull`, `npm install`, `npm run ios`.

## Calendar content

Content lives in JSON files, not in the code:

```
app/public/content/
├── manifest.json          Lists every file and its version
└── holidays/
    ├── 2026.json
    └── 2027.json
```

A holiday entry:

```json
{ "date": "2027-04-14", "type": "holiday", "mercantile": true,
  "name": { "en": "Sinhala & Tamil New Year Day" } }
```

- `type` is `"poya"` or `"holiday"` (public and bank holiday). `mercantile: true` adds the Merc badge.
- A date can have several entries (for example Vesak Poya and May Day).
- `name` can also have `si` and `ta`. English is used when a translation is missing.
- **The calendar shows every year that has a file in the manifest.** To add 2028, add `holidays/2028.json` and list it in `manifest.json`.

**Updating without a new build:** set `VITE_CONTENT_BASE_URL` in `app/.env.local` (see `app/.env.example`) to the stack's `ContentUrl`. The app then checks the remote `manifest.json` and downloads any file whose `version` is higher than its own copy. Until then, the bundled files are used.

Holiday data must be checked against the official government gazette and the CBSL bank holiday list.

## Backend and admin panel (AWS)

Everything runs in one CDK stack, `HiruCalendar`, in **ap-south-1 (Mumbai)**:

| Piece | What it does |
|---|---|
| DynamoDB table | Draft content that staff edit: channels, events, holidays, line-ups, Nekath |
| Content bucket + CloudFront | The published JSON and images the app reads (`ContentUrl`) |
| Admin bucket + CloudFront | The admin panel website (`AdminUrl`) |
| Cognito user pool | Staff sign-in. No self sign-up; groups `editors` and `publishers` |
| HTTP API + Lambda | The admin panel's API (`ApiUrl`) |

**Roles.** Editors can change drafts. Only publishers can press **Publish**. Publish turns the drafts into JSON files, uploads only the files that changed, raises their version in `manifest.json` and clears the CloudFront cache. Phones pick up the change within about 5 minutes.

### First deploy (once)

Needs the AWS CLI signed in with an IAM user (not root) that can create these resources.

```bash
cd backend
npm install
npm run bootstrap                 # one-time CDK setup for this account and region
npm run deploy                    # builds admin/, deploys the stack, prints the URLs
npm run seed                      # copies bundled holidays and the Hiru TV / FM channels into DynamoDB
npm run create-user -- you@hirutv.lk publishers   # emails a temporary password
```

Then put the printed `ContentUrl` into `app/.env.local` as `VITE_CONTENT_BASE_URL`.

### Later changes

- Backend or admin code: `npm run deploy` in `backend/`. `npm run diff` shows what will change first.
- Admin panel on your PC: `npm run admin-config` in `backend/` (writes `admin/public/config.json`), then `npm run dev` in `admin/` and open http://localhost:5174.
- More staff: `npm run create-user -- name@hirutv.lk editors`.
- Checks: `npm run typecheck` and `npm test` in `backend/`; `npm run lint`, `npm test` and `npm run build` in `admin/`.

### Line-up import

Program line-ups can be imported from CSV or Excel on the **Program line-up** page; the page has a template to download. Columns: `channel, date, start, end, title_en, title_si, title_ta, description_en, description_si, description_ta, category`. Dates can be `YYYY-MM-DD` or `DD/MM/YYYY`; times can be `19:30` or `7:30 PM`. Bad rows are listed with their row number and are not imported.

### Push notifications (one-time setup)

The backend for push is in the stack; it needs keys from Google and Apple before it can send.

1. **Android:** create a Firebase project (free) and add an Android app with ID `lk.hirutv.calendar`.
   - Download `google-services.json` into `app/android/app/` (git-ignored).
   - In Project settings → Service accounts, create a private key (a JSON file). Keep it out of git.
2. **iOS:** in the Apple Developer account, create an APNs key (.p8) and note its Key ID and your Team ID. In Xcode, add the **Push Notifications** capability.
3. Connect them to AWS (from `backend/`):
   ```bash
   npm run push-setup -- --fcm path/to/service-account.json
   npm run push-setup -- --apns path/to/AuthKey_XXXX.p8 --key-id XXXX --team-id YYYY
   ```
4. Build the app with `VITE_PUSH_ENABLED=true` and `VITE_API_URL` set in `app/.env.local` (for Xcode debug builds also `VITE_APNS_SANDBOX=true`). Leave push off in builds without the keys: registering without them crashes the app.

Staff send pushes from **Push notifications** in the admin panel, now or at a set Sri Lanka time. Each phone gets the text in its own language.
The table and the content bucket are kept if the stack is ever deleted, so content is not lost by accident.

## Releasing to Google Play (Android)

1. Bump `versionCode` (+1 every upload) and `versionName` in `app/android/app/build.gradle`.
2. In `app/`: `npm run build && npx cap sync android`.
3. Set up signing once (see below), then in Android Studio: **Build → Generate Signed App Bundle / APK → Android App Bundle → release**.
4. Upload the `.aab` in Play Console: internal testing first, then production.

## Releasing to the App Store (iOS)

On the Mac:

1. `git pull`, then in `app/`: `npm install` and `npm run ios`.
2. Select the **App** target. Under **General**, set Version (e.g. `2.0.0`) and Build (+1 every upload). Under **Signing & Capabilities**, choose the team and check the bundle ID is `lk.hirutv.calendar`.
3. Run destination **Any iOS Device (arm64)** → **Product → Archive** → **Distribute App → App Store Connect**.
4. Test with TestFlight, then submit for review.

## Signing keys and secrets

Android release signing reads `app/android/keystore.properties`. That file is ignored by git. Copy [keystore.properties.example](app/android/keystore.properties.example) and fill it in.

| File | What it is | In git? |
|---|---|---|
| `*.keystore` / `*.jks` | Android upload signing key | No |
| `app/android/keystore.properties` | Keystore path and passwords | No |
| `.env.local` | Local settings such as the content CDN URL | No |

Keep backups of the keystore and its passwords outside this computer. Never put passwords in `build.gradle` or any other committed file.
