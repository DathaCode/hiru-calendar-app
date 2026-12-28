# Release: QA checklist and store submission

## 1. Test matrix

Minimum versions: **Android 8.0** (API 26, Capacitor 9's minimum) and **iOS 16** (WidgetKit features used).

| Device | Must test |
|---|---|
| Low-end Android, small screen (e.g. 720 × 1600, Android 12–14) | Everything below; PDF download speed |
| Recent Android, large screen (Android 15–17) | Everything below; exact alarm permission |
| Android tablet or foldable (if available) | Calendar layout side by side |
| iPhone (iOS 17+) and an older iPhone (iOS 16) | Everything below; widgets |
| iPad | Layout only |

Run every check in **English, Sinhala and Tamil**, in **light and dark mode**, and once with **large text**.

## 2. Functional checklist

**First launch**
- [ ] Language picker appears; choice sticks after closing the app
- [ ] With no internet: calendar still works (bundled holidays), no error screens
- [ ] With internet: new content appears within a minute

**Navigation**
- [ ] Bottom tab buttons work on every tab
- [ ] Swipe left/right switches tabs; swiping the month grid changes the month instead
- [ ] Android back button closes sheets first, then goes back, then leaves the app

**Calendar**
- [ ] Today card: date, special day / next special day countdown, lagna link, next event
- [ ] Poya, holiday and mercantile colours and badges correct for 2026 and 2027
- [ ] Tap a day: sheet with holidays, events, notes; add, edit and delete a note
- [ ] Year PDF: progress shows, share sheet opens (or "saved in Documents"), PDF opens and looks right

**Lagna**
- [ ] Today's predictions show for all published lagnas; tone colours right
- [ ] Choose "My lagna": pinned card, star on the tile, shown on the Today card and Today widget
- [ ] Yesterday / tomorrow appear only when published; share works
- [ ] No content published: friendly empty message

**Programs**
- [ ] Channel chips, day picker, "Now" highlighted, scrolls to the live slot
- [ ] Remind me → notification 10 minutes before (lock the phone and wait)

**Events**
- [ ] Featured banner, upcoming / past, event page, map link, tickets link, share, add to calendar
- [ ] Remind me → notification 2 hours before

**Avurudu**
- [ ] Countdown correct to the minute (compare with the published Nekath)
- [ ] "Remind me for all" schedules each Nekath

**Reminders and notifications**
- [ ] Evening-before Poya and holiday reminders (18:00) can be turned off in More
- [ ] Android: exact-alarm prompt shown when needed; reminders survive a phone restart
- [ ] Push (once Firebase/APNs keys are set up): each topic, each language, tap opens the right screen

**Widgets**
- [ ] Today, This month and Avurudu widgets show correct data after opening the app once
- [ ] They update after midnight without opening the app
- [ ] Language change updates widgets within a few seconds
- [ ] Tapping opens the right tab; tapping the lagna panel opens Lagna

**Admin panel (staff)**
- [ ] Editor can save but not publish; publisher can publish and send pushes
- [ ] Each page saves, and its change reaches the phone after Publish

## 3. Android release

1. **Upload key (once).** Create it in Android Studio (*Build → Generate Signed Bundle / APK → Create new…*) and keep the file and passwords somewhere safe (a password manager, plus a backup). Never commit it.
2. Create `app/android/keystore.properties` from `keystore.properties.example` with the key's path, alias and passwords.
3. Raise `versionCode` (by 1 every upload) and `versionName` in `app/android/app/build.gradle`.
4. Build:
   ```
   cd app
   npm run build && npx cap sync android
   cd android && gradlew bundleRelease
   ```
   The file is `app/android/app/build/outputs/bundle/release/app-release.aab`.
5. Play Console → create the app → **Internal testing** → upload the AAB → add testers → test for a few days.
6. Fill in the store listing (`docs/STORE_LISTING.md`), Data safety, content rating and target audience.
7. Promote to **Production**. Use Play App Signing (Google holds the app signing key; you keep the upload key).

## 4. iOS release (on the Mac)

1. Finish the Xcode steps in `docs/WIDGETS.md` (widget extension, App Group, Push Notifications capability).
2. `cd app && npm run build && npx cap sync ios`, then open `ios/App/App.xcworkspace`.
3. Set the version and build number on the App and HiruWidgets targets (same values).
4. *Product → Archive* → *Distribute App → App Store Connect*.
5. TestFlight: add internal testers, test the checklist above.
6. App Store Connect: listing, screenshots, App Privacy, then *Submit for Review*.

## 5. Before the first public release

- [ ] Replace `PRIVACY_EMAIL` in `admin/public/privacy.html` with Hiru's contact address, then deploy
- [ ] Hiru reviews all Sinhala and Tamil text (app, store listing, staff guide)
- [ ] 2027 holidays checked against the gazette; 2027 Nekath published before Avurudu
- [ ] Firebase and APNs keys set up (`npm run push-setup`) and builds made with `VITE_PUSH_ENABLED=true`
- [ ] AWS budget alert set
- [ ] Lagna predictions written for at least the first week
