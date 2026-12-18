# Hiru TV Calendar 2026

A mobile calendar app for Hiru TV / Hiru FM (Sri Lanka) showing every month of 2026 with Poya days, public and bank holidays, and mercantile holidays marked. Users can flip through the months and download the full year as a PDF.

One codebase ships to both **Android** (Google Play) and **iOS** (App Store) using [Capacitor](https://capacitorjs.com/).

<p align="center">
  <img src="SS%20HiruCalendarApp/Screenshot_20251218_130603.png" width="260" alt="January 2026 in the app">
  <img src="SS%20HiruCalendarApp/Screenshot_20251218_130731.png" width="260" alt="Another month in the app">
</p>

---

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Project structure](#project-structure)
- [App identity and versions](#app-identity-and-versions)
- [Requirements](#requirements)
- [Getting started](#getting-started)
- [Day-to-day development](#day-to-day-development)
- [Updating the calendar data](#updating-the-calendar-data)
- [Releasing to Google Play (Android)](#releasing-to-google-play-android)
- [Releasing to the App Store (iOS)](#releasing-to-the-app-store-ios)
- [Signing keys and secrets](#signing-keys-and-secrets)
- [Known limitations](#known-limitations)

---

## Features

- Monthly calendar for January–December 2026, weeks starting Monday
- Weekends (Saturday, Sunday) shown in red
- Colour-coded special days, with a legend:
  - **Poya** – full moon Poya days (with a `POYA` badge)
  - **Public/Bank Holiday**
  - **Mercantile (MERC)** – mercantile holidays (with a `Merc` badge)
- Holiday names printed inside each day
- Hiru TV and Hiru FM branding (logos, colours, footer image)
- **Full-year PDF**: one button renders all 12 months and saves them as `Hiru_TV_Calendar_2026_Full_Year.pdf`
- Responsive layout for phones and tablets, respects notches and safe areas

## How it works

The whole app is a single web page, [HiruCalendarApp/www/index.html](HiruCalendarApp/www/index.html) (HTML, CSS and plain JavaScript, no build step). Capacitor wraps that page in a native Android app and a native iOS app.

| Piece | Used for |
|---|---|
| [Bootstrap 5.3](https://getbootstrap.com/) (CDN) | Layout and buttons |
| [html2canvas 1.4](https://html2canvas.hertzen.com/) (CDN) | Takes an image of each month |
| [jsPDF 2.5](https://github.com/parallax/jsPDF) (CDN) | Joins the 12 images into one PDF |
| Capacitor 8 | Packages the web page as Android and iOS apps |

Inside `index.html`:

- **`holidays2026`**: the list of special days (see [Updating the calendar data](#updating-the-calendar-data))
- **`renderMonth(year, month)`**: draws a 6-week (42-cell) grid for one month
- **Prev / Next buttons**: move between months (limited to January–December)
- **Download button**: hides the controls, renders each month, captures it with html2canvas, adds it to a jsPDF document and saves it

## Project structure

```
.
├── README.md
├── .gitignore
├── SS HiruCalendarApp/            Screenshots (for stores and this README)
└── HiruCalendarApp/               The app
    ├── www/                       ★ The app itself – edit here
    │   ├── index.html             Page, styles, calendar logic and holiday data
    │   └── assets/                logo.png, hiru_fm_logo.png, footer.png
    ├── capacitor.config.json      App name, app ID, web folder
    ├── package.json               Capacitor dependencies
    ├── android/                   Native Android project (open in Android Studio)
    │   ├── app/build.gradle       Version numbers, app ID, signing config
    │   ├── variables.gradle       SDK versions
    │   └── app/src/main/res/      App icons, splash screens, app name
    ├── ios/                       Native iOS project (open in Xcode on a Mac)
    │   └── App/
    │       ├── App.xcodeproj      Bundle ID, versions, signing
    │       ├── App/Info.plist     Display name, orientations
    │       ├── App/Assets.xcassets App icon and splash
    │       └── Podfile            iOS dependencies (CocoaPods)
    ├── keys/                      Android signing keystore – NOT in git
    └── KEYSTORE_INFO.txt          Keystore details – NOT in git
```

Generated files you don't edit by hand: `android/app/src/main/assets/public/` and `ios/App/App/public/` are copies of `www/` that `npx cap sync` creates.

## App identity and versions

| | Android | iOS |
|---|---|---|
| App name | Hiru TV Calendar 2026 | Hiru TV Calendar 2026 |
| App ID | `lk.hirutv.calendar2026` | `lk.hirutv.hirucalendar2026` |
| Where it's set | `android/app/build.gradle` (`applicationId`) | Xcode → Signing & Capabilities (`PRODUCT_BUNDLE_IDENTIFIER`) |
| Current version | `versionName` 1.0.3, `versionCode` 4 | Version 1.0, Build 1 |
| Minimum OS | Android 6.0 (SDK 23) | iOS 15.0 |
| Target / compile SDK | 35 | — |

The two platforms use different IDs on purpose. Once an app is published, its ID must never change, or the store treats it as a new app.

`capacitor.config.json` holds `lk.hirutv.calendar2026` as `appId`. Capacitor only uses that value when a platform is first created; it does not overwrite the IDs above.

## Requirements

**Windows PC (development and Android builds)**

- [Node.js](https://nodejs.org/) LTS (includes npm)
- [Android Studio](https://developer.android.com/studio) with the Android SDK
- Git

**Mac (iOS builds only)**

- Xcode (latest from the Mac App Store)
- CocoaPods: `sudo gem install cocoapods` or `brew install cocoapods`
- Node.js and Git
- An Apple Developer account

## Getting started

```bash
git clone https://github.com/DathaCode/hiru-calendar-app.git
cd hiru-calendar-app/HiruCalendarApp
npm install
npx cap sync
```

Then open the native project you need:

```bash
npx cap open android   # Android Studio
npx cap open ios       # Xcode (Mac only)
```

On Windows, `npx cap sync` prints warnings that CocoaPods and xcodebuild are missing. That's expected; those steps run on the Mac.

## Day-to-day development

1. **Edit** files in `HiruCalendarApp/www/`.
2. **Preview** quickly by opening `www/index.html` in a browser (Chrome DevTools' phone mode is useful).
3. **Copy changes into the apps**: run `npx cap sync` from `HiruCalendarApp/`.
4. **Test on Android**: in Android Studio, pick a phone or emulator and press Run.
5. **Commit and push** to GitHub.
6. **On the Mac**: `git pull`, then `npx cap sync ios`, then test in Xcode.

GitHub is how work moves between the PC and the Mac: always push from one before you pull on the other.

**Adding phone features** (notifications, sharing, saving files…): install the official Capacitor plugin, then sync. It works on both platforms.

```bash
npm install @capacitor/local-notifications
npx cap sync
```

## Updating the calendar data

All special days live in the `holidays2026` object near the bottom of `www/index.html`:

```js
"2026-04-14": [
  { name: "Sinhala & Tamil New Year Day", type: "holiday" },
  { name: "Mercantile", type: "merc" }
],
```

- The key is the date as `YYYY-MM-DD`.
- Each entry has a `name` and a `type`: `"poya"`, `"holiday"` or `"merc"`.
- One day can have several entries; the cell gets every matching colour and badge.
- `merc` entries show a `Merc` badge only; their name isn't printed.

## Releasing to Google Play (Android)

1. Bump the version in `HiruCalendarApp/android/app/build.gradle`:
   - `versionCode` (+1 every upload; Play rejects a number it has seen before)
   - `versionName` (the version users see, e.g. `"1.1.0"`)
2. Run `npx cap sync android`.
3. In Android Studio, choose **Build → Generate Signed App Bundle / APK → Android App Bundle**.
4. Select the keystore in `HiruCalendarApp/keys/` and enter the details from `KEYSTORE_INFO.txt`.
5. Choose the **release** variant. The `.aab` file is written to `android/app/release/`.
6. Upload the `.aab` in [Google Play Console](https://play.google.com/console) → the app → **Release → Production → Create new release**.

## Releasing to the App Store (iOS)

On the Mac:

1. `git pull`, then in `HiruCalendarApp/`: `npm install` and `npx cap sync ios`.
2. `npx cap open ios` to open Xcode.
3. Select the **App** target:
   - **General**: bump **Version** (e.g. `1.1.0`) and **Build** (+1 every upload).
   - **Signing & Capabilities**: tick *Automatically manage signing*, choose your team, check the bundle ID is `lk.hirutv.hirucalendar2026`.
4. Set the run destination to **Any iOS Device (arm64)**.
5. **Product → Archive**. When it finishes, the Organizer opens.
6. **Distribute App → App Store Connect → Upload**.
7. In [App Store Connect](https://appstoreconnect.apple.com/), wait for the build to process, add it to a new version, and submit it for review. Use TestFlight to test on real iPhones first.

Use the same version name on both platforms (e.g. 1.1.0 everywhere) to keep releases easy to track.

## Signing keys and secrets

| File | What it is | In git? |
|---|---|---|
| `HiruCalendarApp/keys/hiru-calendar.keystore` | Android upload signing key | No (ignored) |
| `HiruCalendarApp/KEYSTORE_INFO.txt` | Keystore alias and passwords | No (ignored) |

**Keep backups of both files somewhere safe outside this computer** (a password manager or a private cloud drive). Without them you can't publish Android updates.

iOS signing needs no files in the repo: Xcode gets certificates from your Apple Developer account.

Never commit keystores, passwords, `.env` files or API keys. `.gitignore` already blocks `*.keystore`, `*.jks` and `KEYSTORE_INFO.txt`.

## Known limitations

- **2026 only.** The year is fixed in the code (titles, month range, holiday list, PDF name). A new year needs a new holiday list and those values updated.
- **Internet needed on first load.** Bootstrap, html2canvas and jsPDF load from a CDN. Without a connection the layout breaks and the PDF button doesn't work. Saving those files into `www/` would make the app work fully offline.
- **Holiday data is entered by hand** in `index.html` and must be checked against the official Sri Lankan government gazette.
