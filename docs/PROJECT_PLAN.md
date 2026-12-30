# Hiru Calendar v2: Project Plan

Status: draft, 21 Dec 2026. Neither app is in a store yet, so v2 is the first public release on Google Play and the App Store.

## Goals

1. Hiru staff can publish events, program line-ups, holidays and Nekath times **without a new app build**.
2. Push notifications to all users, by topic and language.
3. Program line-up for every Hiru TV and FM channel.
4. Smart reminders and personal notes.
5. Sinhala / Tamil / English interface.
6. Sinhala and Tamil New Year (Avurudu) Nekath times, updated yearly.
7. Home screen widgets (Android and iOS).
8. A modern React interface that works offline.
9. Works for any year, not only 2026.

## Decisions taken

| Topic | Decision |
|---|---|
| Cloud | AWS (Hiru's existing account) |
| Front end | React + TypeScript + Vite, Ionic React for native-feel components, Capacitor 9 for Android and iOS (Android 8.0+, target SDK 37) |
| Store status | Both apps are new listings. App IDs can drop the year (proposed `lk.hirutv.calendar` on both platforms; confirm before first upload, it can never change after) |
| App name | "Hiru Calendar" (no year) |
| Channels | All Hiru TV and FM channels, stored as data so channels can be added without a build |

## Architecture

```
 Hiru staff                                   Public users
     |                                              |
 Admin panel (React, S3 + CloudFront)          Mobile app (Capacitor + React)
     | sign-in: Cognito                             |  reads JSON, caches offline
     v                                              v
 API Gateway + Lambda ──> DynamoDB ──Publish──> S3 ──> CloudFront (content CDN)
                                   |                         manifest.json
                                   |                         holidays/2027.json
                                   |                         events.json
                                   |                         programs/<channel>/<date>.json
                                   |                         nekath/2027.json
                                   |                         app/latest.json + app/bundles/<version>.zip (live updates)
                                   v
                                Amazon SNS mobile push ──> FCM (Android) / APNs (iOS)
                                   ^
 App registers its push token ──> API Gateway + Lambda (creates SNS endpoint, subscribes to topics)
```

### Why this shape
- **The public app only reads static JSON from CloudFront.** That stays fast and cheap even when a TV promo sends a spike of users, and needs no servers.
- **Staff edit in DynamoDB through the admin panel**; pressing **Publish** writes fresh JSON to S3, bumps the version in `manifest.json` and clears the CloudFront cache.
- At launch (and on resume) the app downloads `manifest.json` and fetches only the files whose version changed. The last good copy is kept on the phone, and a copy bundled in the app is used on first launch without internet.

### Three ways the app changes

| Change | Mechanism | Store release? |
|---|---|---|
| Content (events, line-up, holidays, Nekath, banners) | Publish from admin panel | Never |
| Web-layer code (UI, bug fixes) | Live update: `@capgo/capacitor-updater` downloads a new web bundle zip from our own CloudFront (self-hosted, no Capgo subscription) | No |
| Native code (widgets, new plugins, permissions) | Normal build | Yes |

### Push notifications on AWS
- Amazon SNS sends to both platforms. **Android push always goes through Google's FCM**, so a Firebase project is still needed **only to get the FCM sending credential**; no data or users are stored there.
- iOS uses an APNs key (.p8) from the Apple Developer account, uploaded to SNS.
- Topics: `events`, `programs`, `avurudu`, `holidays`, each per language (e.g. `events-si`). Users choose topics in Settings.
- The admin panel's **Send push** button calls a Lambda that publishes to the chosen topic, and can schedule pushes (e.g. each Nekath time) with EventBridge Scheduler.

### Other AWS pieces
- **Infrastructure as code**: AWS CDK (TypeScript) in `backend/`, one stack `HiruCalendar` in **ap-south-1 (Mumbai)**: DynamoDB, the content and admin S3 buckets with CloudFront, Cognito, an HTTP API with one Lambda. Everything is reproducible from the repo with `npm run deploy`. (Plain CDK was chosen over Amplify Gen 2: fewer moving parts and full control of the CloudFront cache rules.)
- **Crash reporting / analytics**: not Amazon Pinpoint (end of support in 2026). Use Sentry (free tier) for crashes and CloudFront logs for usage, or add Firebase Analytics later if wanted.
- **Expected cost**: low. S3, CloudFront, Lambda and DynamoDB at this scale are mostly within free tiers or a few dollars a month; SNS mobile push includes 1 million free deliveries a month. Confirm with the AWS Pricing Calculator once audience size is known.

## Content model (summary)

All user-facing text has `en`, `si` and `ta` fields.

- **Channel**: id, type (`tv`/`fm`), name, logo, stream URL, colour.
- **Program slot**: channel, date, start, end, title, description, image, category.
- **Event**: id, date, time, title, venue, presented by (channel), image, link, push flag.
  Example:
  ```json
  { "id": "abba-2026-12-19", "date": "2026-12-19", "time": "19:00",
    "title": { "en": "The 70s Show Ft. ABBA & Baccara", "si": "…", "ta": "…" },
    "venue": "Havelock Sports Ground, Colombo", "presentedBy": "gold-fm",
    "image": "https://cdn…/events/abba.jpg", "notify": true }
  ```
- **Special day** (per year): date, type (`poya`, `holiday`, `bank`, `merc`), name.
- **Nekath** (per year): order, date-time, title, description, direction, colour.
- **Lagna day** (`lagna/<date>.json`): for each of the 12 lagnas a tone (favourable / challenging / risky), the prediction, lucky colour and lucky number. Written mainly in Sinhala, so no language is required. Published from 3 days back to 7 days ahead.

## App screens

Bottom tabs: **Calendar · Programs · Events · Lagna · Avurudu** (shown in season) **· More**. Swipe left or right to move between tabs (on the month grid, a swipe changes the month).

- **Calendar**: swipe between months, Today button, colour-coded days, day sheet with holidays, events, notes and reminders, year PDF download.
- **Programs**: channel picker (TV / FM), Now & Next, day schedule, Remind me, Listen / Watch live link.
- **Events**: upcoming list and featured banner, event page, Remind me, share, add to phone calendar.
- **Lagna** (අද දවසේ ලග්න පලාපල): today's predictions for all 12 lagnas, updated daily from the admin panel; "my lagna" pinned at the top, yesterday / tomorrow when published, share.
- **Avurudu**: countdown to the next Nekath, full list, "Remind me for all".
- **More**: notes, reminders, language, notification topics, dark mode, text size, about, privacy policy.

Smart reminders (all optional, local notifications): evening before Poya and holidays, before each Nekath, before saved programs and events, and personal reminders on notes.

## Widgets (native)

- **Today**: date, Poya / holiday, next event, and the user's lagna for today.
- **Month**: mini calendar with special days.
- **Avurudu countdown** (in season).

The app writes a small data snapshot to shared storage (Android SharedPreferences, iOS App Group) for the widgets to read. Android widget in Kotlin (Jetpack Glance), built on Windows; iOS widget in SwiftUI / WidgetKit, built on the Mac.

## Repository layout (target)

```
hiru-calendar-app/
  app/        React + Ionic + Capacitor mobile app (replaces HiruCalendarApp/)
    android/  ios/  src/  public/content-fallback/
  admin/      React admin panel for staff
  backend/    AWS CDK: Cognito, DynamoDB, Lambdas, S3, CloudFront, SNS
  docs/       this plan, release guides
```

## Phases

| # | Phase | Main work | Estimate |
|---|---|---|---|
| 0 | Year-free foundation | New React app scaffold, final app IDs and name, 2026 + 2027 holiday data as JSON, offline-bundled libraries | 1 week |
| 1 | App shell & UI | Tabs, calendar screen, day sheet, theming, dark mode, three languages and fonts | 2–3 weeks |
| 2 | AWS backend & admin | Infrastructure, admin panel (events, channels, line-up with CSV import, holidays, Nekath), publish flow | 2–3 weeks |
| 3 | Features | Events, programs, notes & reminders, push via SNS, Avurudu | 3–4 weeks |
| 4 | Widgets | Android, then iOS | 2 weeks |
| 5 | QA & release | Real-device testing, live updates, Play internal test → production, TestFlight → App Store | 1–2 weeks |

Total about 11–15 weeks for one developer. **Hard deadline: the Avurudu feature live by early March 2027** (New Year mid-April 2027).

## Task breakdown

Tick items as they are done. Each phase ends with a working build on a real Android phone.

### Phase 0: Year-free foundation (1 week)
- [x] Confirm final app IDs and name: `lk.hirutv.calendar`, "Hiru Calendar" (21 Dec 2026)
- [x] Scaffold `app/` with Vite + React + TypeScript + Ionic React
- [x] Add Capacitor 9, create fresh `android/` and `ios/` projects with the new IDs (iOS SPM links finish with `npx cap sync ios` on the Mac)
- [x] Copy over icons, splash screens and Hiru logos; set brand colours as theme variables
- [x] Define TypeScript types for special days and `manifest.json`
- [ ] Types for channels, programs, events and Nekath (moved to Phases 2–3, defined with the admin panel)
- [x] Convert the 2026 holidays from `index.html` to `holidays/2026.json`; add `holidays/2027.json` (Gazette 2493/05, from secondary sources)
- [ ] Hiru to verify 2027 against the gazette and CBSL list, especially whether Vesak Poya (19 May 2027) is mercantile
- [x] Content loader: bundled fallback → cached copy → CloudFront, by manifest version
- [x] Bundle all libraries and fonts locally (no CDN) so the app works offline
- [x] Move the old app to `legacy/` for reference; update README
- [x] Release signing reads a git-ignored `keystore.properties`; password removed from the old build file
- [ ] Install Android Studio (includes the JDK) and run the first build on a phone
- [ ] Milestone: app shows 2026 and 2027 calendars on an Android phone with no internet (checked in the browser; phone test pending)

### Phase 1: App shell & UI (2–3 weeks)
- [x] Bottom tab navigation: Calendar, Programs, Events, Avurudu (shown 1 March–30 April), More. Programs, Events and Avurudu show "coming soon" until Phase 3
- [x] Calendar month view: swipe, Today button, month picker, colour-coded Poya / holiday / mercantile days, legend
- [x] Day detail sheet (special days, "in N days"); events, notes and reminders join in Phase 3
- [x] Year PDF download (rebuilt; share sheet on phones, in the chosen language)
- [x] i18next with `en`, `si`, `ta` files; first-launch language picker; Noto Sans Sinhala / Tamil fonts; month and weekday names in our own files (browsers lack Sinhala date data)
- [ ] Sinhala and Tamil holiday names in the holiday data (`name.si`, `name.ta`)
- [x] Dark mode (follow phone / light / dark), adjustable text size, safe areas, tablet layout
- [x] Loading skeletons and empty states (content is bundled, so the calendar needs no offline state)
- [ ] Milestone: UI review with Hiru team (screenshots in all three languages)

### Phase 2: AWS backend & admin panel (2–3 weeks)
- [x] AWS access set up: IAM user for the CLI, region ap-south-1 (Mumbai)
- [ ] AWS budget alert (Billing console, e.g. USD 20 a month)
- [x] CDK project in `backend/`: Cognito (staff only, no self sign-up), DynamoDB single table, HTTP API + Lambda
- [x] S3 content bucket + CloudFront distribution
- [ ] Custom domains and certificates (when Hiru provides the domains)
- [x] Publish: DynamoDB → JSON files in S3, bump manifest versions only for changed files, invalidate CloudFront
- [x] Admin panel in `admin/`: sign-in, CRUD for channels, events (with image upload), program line-up, special days, Nekath
- [x] Line-up CSV / Excel import with preview and validation
- [x] Trilingual text inputs with "missing translation" warnings
- [x] Staff roles: editor (draft) and publisher (publish + push)
- [x] First deploy to AWS (stack `HiruCalendar`, ap-south-1), seed holidays and channels
- [x] Create the first publisher account (more staff: `npm run create-user` in `backend/`)
- [ ] Milestone: a staff member publishes an event and it appears in the app without a build

### Phase 3: Features (3–4 weeks)
- [x] Events: list, featured banner, detail page, share, add to phone calendar (Google Calendar link on Android, .ics on iOS), shown on the calendar day
- [x] Programs: channel picker (TV / FM), Now & Next, day schedule, Watch / Listen live links
- [x] Notes on any day, stored on the phone, with an optional reminder
- [x] Local reminders: personal, program, event, Poya eve, holiday, Nekath; exact-alarm permission on Android (code done; test on phones)
- [x] Push backend: SNS topics, devices table, `npm run push-setup` to connect FCM and APNs
- [ ] Push keys: Firebase project (service account JSON + `google-services.json`), APNs key; then `npm run push-setup` and builds with `VITE_PUSH_ENABLED=true`
- [x] Deploy the Phase 3 backend changes
- [x] Token registration API (API Gateway + Lambda → SNS endpoint + topic subscriptions)
- [x] Notification topic settings in the app; tapping a push opens the right screen
- [x] Admin "Send push" (now or scheduled via EventBridge Scheduler)
- [x] Avurudu: countdown, Nekath list, "Remind me for all", seasonal tab (and a link in More all year)
- [ ] Milestone: Avurudu feature complete with 2027 Nekath data (by early March 2027)

### Phase 4: Widgets (2 weeks)
- [x] Capacitor bridge to write a widget data snapshot (SharedPreferences / App Group); see `docs/WIDGETS.md`
- [x] Android widgets: Today, Month, Avurudu countdown (Java + RemoteViews instead of Glance: no Kotlin/Compose build setup in a Java project)
- [x] First Android build in Android Studio (Java 21 toolchain; tested on a real Android phone)
- [x] iOS widgets in SwiftUI / WidgetKit: same three (source in `app/ios/HiruWidgets`)
- [ ] On the Mac: add the Widget Extension target and App Group in Xcode (steps in `docs/WIDGETS.md`)
- [x] Widgets refresh at midnight and when content changes
- [ ] Milestone: widgets working on a real Android phone and iPhone

### Phase 4b: Feedback from the first phone test
- [x] Daily Lagna predictions: Lagna tab, admin page, publishing (`lagna/<date>.json`)
- [x] Swipe between tabs
- [x] Modern look: Today card on the calendar, floating tab bar, bolder titles and cards
- [x] Widgets redesigned: Hiru gradients, frosted panels, Hiru sun; Today widget shows "my lagna"
- [x] PDF download: progress per month, lighter render, saved to Documents if sharing fails
- [x] Deploy the backend and admin panel changes (deployed 2026-12-28)
- [ ] Hiru: decide who writes the daily Lagna predictions (original text, not copied from other sites)
- [x] iOS widget redesign to match Android (gradients, frosted panels, logo, my lagna; Today now small/medium/large)
- [ ] Build and check the iOS widgets on the Mac (docs/WIDGETS.md; copy HiruLogo.imageset)

### Phase 5: QA & release (1–2 weeks)
- [x] Live updates: `@capgo/capacitor-updater` (manual mode) with bundles on our CloudFront; `npm run app-bundle` to publish and roll back (docs/RELEASE.md section 5)
- [x] Live update test on a real phone, including rollback (2026-12-30: 2.0.2 applied on background, then `rollback builtin`; latest.json left at builtin)
- [ ] Sentry crash reporting (needs a Sentry account from Hiru; then add it to the Data safety answers)
- [x] Test matrix and QA checklist: `docs/RELEASE.md` (Android 8+, iOS 16+, three languages, light/dark, offline)
- [ ] Run the QA checklist on real devices
- [x] Privacy policy page: `admin/public/privacy.html` (needs Hiru's contact email); Data safety and App Privacy answers in `docs/STORE_LISTING.md`
- [x] Store listing text in English, Sinhala and Tamil: `docs/STORE_LISTING.md` (Hiru to review)
- [ ] Store screenshots and Play feature graphic
- [x] Release build checked: `gradlew bundleRelease` builds (R8 shrinking on); signing via `keystore.properties`
- [ ] Android: create the upload key, signed AAB → internal testing → production
- [ ] iOS: archive → TestFlight → App Store review
- [x] Release guide for staff: `docs/STAFF_GUIDE.md`

## Risks

| Risk | Mitigation |
|---|---|
| Nekath or 2027 holiday data arrives late | Admin panel lets staff publish the data any time without a build |
| Wrong translations of holiday or Nekath terms | Hiru staff review every string before release |
| Store review delays (first listing) | Submit to TestFlight / Play internal testing early in Phase 5 |
| Exact-alarm permission refused by the user | Fall back to inexact reminders and explain in the app |
| Traffic spike after on-air promotion | Public app only reads CloudFront-cached files |
| Signing keys lost | Back up keystore and APNs key outside the laptop (see README) |

## Accounts and items needed from Hiru

- [ ] Google Play developer account registered as an **organisation** (needs D-U-N-S number; avoids the 12-tester / 14-day rule for new personal accounts)
- [ ] Apple Developer Program, organisation enrolment
- [x] AWS: an IAM user for development (not the root account), region ap-south-1 (Mumbai)
- [ ] Firebase project (free) for the FCM credential only
- [ ] Final list of TV and FM channels with logos, colours and live-stream links
- [ ] Source of the program schedule (export from the broadcast system, or manual entry)
- [ ] Official 2027 holiday gazette and the 2027 Nekath list
- [ ] Sinhala and Tamil translations reviewed by Hiru staff
- [ ] Privacy policy URL (required by both stores)
- [ ] Domain for the content CDN and admin panel (e.g. `calendar-cdn.hirutv.lk`, `calendar-admin.hirutv.lk`)

## Development workflow

- Day to day: `npm run dev` in Chrome device mode.
- Android: real phone over USB with live reload (`npx cap run android -l --external`); Android Studio for release builds and the widget. The VS Code "Android iOS Emulator" extension only launches emulators already installed by Android Studio / Xcode.
- iOS: MacBook Air with Xcode for the simulator, the widget, archiving and upload; push tested on a real iPhone through TestFlight.
- Code moves between Windows and Mac through GitHub.
