# Publishing Hiru Calendar 2.0.0 on Google Play and the App Store

Step by step, for the first release. Both stores review a new app before it goes live: allow **1–2 days for Apple** and **up to a week for Google**.

Text for the listings is in [STORE_LISTING.md](STORE_LISTING.md). Graphics are in [`store-assets/`](../store-assets). QA checklist: [RELEASE.md](RELEASE.md).

| | |
|---|---|
| App name | Hiru Calendar |
| Package / bundle ID | `lk.hirutv.calendar` (never change it after the first upload) |
| Version | 2.0.0, build 1 (Android `versionCode` 1, iOS build 1) |
| Privacy policy | https://d1393au3mp4bve.cloudfront.net/privacy.html |
| Price | Free, no ads, no in-app purchases |
| Push notifications | **Off in this release** (no Firebase / APNs keys yet) |

---

## 0. Before either store

- [x] **Privacy contact email** is set in `admin/public/privacy.html`. Redeploy the admin site (`cd backend && npm run deploy`). Both stores open this page during review.
- [ ] **Publish content** from the admin panel: holidays, events, program line-ups, and **Lagna predictions for at least the next few days**. Reviewers open every tab, and an empty tab can get the app rejected as unfinished.
- [ ] **Sinhala and Tamil review** by Hiru: app text, holiday names, store listing text.
- [ ] `app/.env.local` has `VITE_CONTENT_BASE_URL` and `VITE_API_URL` set, and `VITE_PUSH_ENABLED=false`.
- [ ] Commit everything and pull the same commit on the Mac.

---

## 1. Google Play

You need: the company's Play Console account (owner or admin access), Android Studio on Windows.

> If the Play account is a **personal** account created after November 2023, Google requires a closed test with at least 12 testers for 14 days before the first production release. **Organization** accounts skip this. Check under *Settings → Developer account → Account details*.

### 1.1 Upload key (once, keep it forever)

1. Android Studio → *Build → Generate Signed App Bundle or APK… → Android App Bundle → Next → Create new…*
   - If that menu item is greyed out, Android Studio has opened the wrong folder. Use *File → Open* and pick **`app/android`**, not the repo root. Wait for the Gradle sync to finish.
   - Or, without the wizard, run this in PowerShell. It asks for the passwords and certificate details:
     ```
     & 'F:\android-studio\jbr\bin\keytool.exe' -genkeypair -v -keystore D:\keys\hiru-calendar-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
     ```
2. Save it **outside the repo**, for example `D:\keys\hiru-calendar-upload.jks`. Alias: `upload`. Validity: 25 years or more. Fill in the certificate (organisation: Hiru TV, country: LK).
3. Store the `.jks` file and both passwords in the company password manager, with a second backup copy. Losing it means asking Google to reset the key, which takes days.
4. Close the wizard. Copy `app/android/keystore.properties.example` to `app/android/keystore.properties` and fill in the path, alias and passwords. Git ignores this file: never commit it.

### 1.2 Build the release bundle

```
cd app
npm run build
npx cap sync android
cd android
$env:JAVA_HOME='F:\android-studio\jbr'; .\gradlew.bat bundleRelease
```

The file is `app/android/app/build/outputs/bundle/release/app-release.aab`. Install a release APK on a phone once (`.\gradlew.bat assembleRelease`) and open each tab before uploading.

### 1.3 Create the app

Play Console → **Create app**:

- App name: **Hiru Calendar**
- Default language: **English (United Kingdom)** or English (US)
- App or game: **App**. Free or paid: **Free**
- Tick the declarations → **Create app**

### 1.4 App content (*Policy → App content*)

Answer every item. Each shows a green tick when done.

| Item | Answer |
|---|---|
| Privacy policy | the URL above |
| App access | All functionality is available without special access (no login) |
| Ads | No, my app does not contain ads |
| Content rating | Questionnaire: category **Reference, News, or Educational**. Answer **No** to violence, sexual content, language, controlled substances, gambling, user interaction and sharing. Expected rating: Everyone / PEGI 3 |
| Target audience | **13–15, 16–17 and 18+**. Not appealing to children: **No**. Selecting under-13 brings in the Families policy |
| News app | No |
| Data safety | **No user data collected or shared**, because push is off in this release. Encrypted in transit: Yes. When push is turned on later, update this form as in STORE_LISTING.md ("Device or other IDs") |
| Government app | No |
| Financial features | My app doesn't provide any financial features |
| Health | No health features |
| Exact alarms (if asked) | The app schedules user-requested reminders for Poya days, programs and Nekath times |

### 1.5 Store listing (*Grow → Store presence → Main store listing*)

| Field | Use |
|---|---|
| App name | Hiru Calendar |
| Short description | STORE_LISTING.md, "Short description" (max 80 characters) |
| Full description | STORE_LISTING.md, "Full description" (English) |
| App icon | `store-assets/android/play-icon-512.png` |
| Feature graphic | `store-assets/android/feature-graphic-1024x500.png` |
| Phone screenshots | `store-assets/android/screenshots/` (2 to 8 images, 1080 × 1920) |
| Category | Lifestyle. Tags: Calendar, Entertainment |
| Contact details | Hiru's support email (required), website https://www.hirutv.lk |

Add **Sinhala (si-LK)** and **Tamil (ta-IN)** translations: *Manage translations → Add your own translations*, then paste the Sinhala and Tamil texts.

Under *Store settings*, choose category **Lifestyle** and fill in the contact email.

### 1.6 Internal test first

1. *Test and release → Testing → Internal testing → Create new release*.
2. App signing: choose **Use Google-generated key** (Play App Signing). You keep only the upload key.
3. Upload `app-release.aab`. Release name: `2.0.0 (1)`. Release notes (en-GB): "First release of the new Hiru Calendar."
4. *Testers* tab: create an email list with your team's Google accounts → **Save** → copy the opt-in link.
5. On a phone signed in with a tester account: open the link → *Accept* → install from Play. Run through RELEASE.md section 2.

### 1.7 Production

1. *Test and release → Production → Countries/regions*: add **Sri Lanka** and any others, such as countries with large Sri Lankan communities, or all.
2. *Production → Create new release → Add from library* → pick 2.0.0 (1) → release notes → **Next → Save**.
3. *Publishing overview* → **Send changes for review**. Leave managed publishing off, so the app goes live as soon as it's approved.

### 1.8 Later updates

- Web-only changes: live update, no store release (RELEASE.md section 5).
- Native changes: raise `versionCode` by 1 and set the new `versionName` in `app/android/app/build.gradle`, build, upload to Production.

---

## 2. Apple App Store

You need: the company's Apple Developer account (Admin or App Manager role, plus access to Certificates), the MacBook with Xcode 15 or later, and an iPhone for testing.

### 2.1 Identifiers (developer.apple.com → *Certificates, Identifiers & Profiles*)

1. **Identifiers → + → App Groups**: `group.lk.hirutv.calendar`, description "Hiru Calendar widgets".
2. **Identifiers → + → App IDs → App**:
   - Bundle ID `lk.hirutv.calendar` (explicit), description "Hiru Calendar".
   - Capabilities: **App Groups** (assign the group above). Leave Push Notifications unticked for now.
3. Again for the widget: bundle ID `lk.hirutv.calendar.HiruWidgets`, capability **App Groups** (same group).

Xcode's automatic signing creates the certificates and profiles; you don't need to make them by hand.

### 2.2 Build on the Mac

```
git pull
cd app
npm ci
# copy .env.local from the Windows machine (same values, VITE_PUSH_ENABLED=false)
npm run ios        # builds, syncs, opens Xcode
```

The first time only, follow **docs/WIDGETS.md, iOS steps 2–5**:

- add the Widget Extension target `HiruWidgets`;
- use `app/ios/HiruWidgets/HiruWidgets.swift`;
- copy `HiruLogo.imageset` into the extension's `Assets.xcassets`;
- add the App Group to both targets;
- set the widget's minimum iOS to 16.0.

### 2.3 Signing and version, in Xcode

For **both** targets (App and HiruWidgets), *Signing & Capabilities*:

- **Automatically manage signing**: on
- **Team**: the company team
- Bundle IDs as above. **App Groups**: `group.lk.hirutv.calendar` ticked

*General* tab, on both targets:

- **Version 2.0.0**, **Build 1**
- App target: deployment target iOS 16.0 or lower; device: **iPhone** (already set)

Run on your iPhone (select it as the destination, then ▶). Open each tab, add the widgets to the home screen, and check that they show data.

### 2.4 Archive and upload

1. Destination: **Any iOS Device (arm64)**.
2. *Product → Archive*. Wait for the Organizer window.
3. **Distribute App → App Store Connect → Upload** → keep the defaults (automatic signing, upload symbols) → **Upload**.
4. The build appears in App Store Connect after about 10–30 minutes, once processing finishes. There's no encryption question: `ITSAppUsesNonExemptEncryption` is already set to *No* in Info.plist.

### 2.5 Create the app record (appstoreconnect.apple.com → *Apps → + → New App*)

| Field | Value |
|---|---|
| Platform | iOS |
| Name | Hiru Calendar (must be unique on the store; if taken, use "Hiru TV Calendar") |
| Primary language | English (U.K.) |
| Bundle ID | lk.hirutv.calendar |
| SKU | hiru-calendar |
| User access | Full access |

### 2.6 App information and pricing

- *App Information*: subtitle (STORE_LISTING.md, max 30 characters); category **Lifestyle**, secondary **Reference**; content rights: "does not contain third-party content" (Hiru owns the content).
- *Age Rating*: answer **None / No** to everything → **4+**.
- *Pricing and Availability*: Free; all countries or a chosen list.
- *App Privacy*:
  - Privacy policy URL (above).
  - **Get Started → "No, we do not collect data from this app"**, because push is off. When push is turned on later, change it to *Identifiers → Device ID → App Functionality, not linked, no tracking*.

### 2.7 Version page (*iOS App → 2.0.0 Prepare for Submission*)

| Field | Value |
|---|---|
| Screenshots | **6.9" display: 1320 × 2868** (required). Take them on the Mac in the *iPhone 16 Pro Max* simulator with ⌘S, saved to the Desktop. Use the same screens as for Android: STORE_LISTING.md, "Screenshots to take". Put copies in `store-assets/ios/screenshots/` |
| Promotional text | Optional, for example "Poya days, holidays and Hiru TV & FM line-ups in Sinhala, Tamil and English" |
| Description | STORE_LISTING.md, full description (English) |
| Keywords | STORE_LISTING.md, "Keywords" (max 100 characters) |
| Support URL | https://www.hirutv.lk (or a contact page) |
| Marketing URL | Optional |
| Copyright | 2026 Hiru TV |
| Build | **+** → choose 2.0.0 (1) |
| App Review: sign-in required | **No** |
| App Review: contact | Name, phone, email of the person Apple can call |
| App Review: notes | "No account needed. Content (holidays, Hiru TV/FM program schedules, events, daily Lagna predictions) is published by Hiru TV staff and downloaded from our server. Push notifications are not used in this version. Widgets: Today, This month, Avurudu countdown." |
| Version release | *Automatically release this version* |

Add **Sinhala** and **Tamil** localisations only if the App Store offers them for your account (*App Information → Localizable information*). Otherwise put a short Sinhala paragraph in the English description.

### 2.8 TestFlight (recommended before submitting)

*TestFlight* tab → the build → *Internal Testing* → add your team → install the **TestFlight** app on an iPhone → test, including widgets.

### 2.9 Submit

On the version page: **Add for Review → Submit to App Review**. You get an email when the status changes. If Apple rejects it, the reason appears in *App Review*. Fix it, upload a new build with build number 2, and resubmit.

### 2.10 Later updates

- Web-only changes: live update (RELEASE.md section 5).
- Native changes: raise the build number (and the version) on **both** targets, keep them equal to Android's `versionCode` / `versionName`, archive, upload, submit.

---

## 3. After both apps are live

- [ ] Replace the interim icon and splash with Hiru's official high-resolution logo (1024 px or vector). The current ones are made from the 432 px launcher artwork
- [ ] Turn on push: Firebase and APNs keys → `npm run push-setup` → build with `VITE_PUSH_ENABLED=true` → update Data safety and App Privacy
- [ ] Sentry crash reporting (needs an account), then update both privacy forms
- [ ] Add the store links to hirutv.lk and Hiru's social media
