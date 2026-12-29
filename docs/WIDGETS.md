# Home screen widgets

Three widgets on Android and iOS:

| Widget | Shows | Tap opens |
|---|---|---|
| **Today** | Date, today's Poya or holiday (or the next one, with "in 3 days"), the next Hiru event | Calendar |
| **This month** | Monday-first month grid; Poya days, holidays and today marked | Calendar |
| **Avurudu countdown** | Days to the main Nekath time (hours, or a live timer on iOS, on the last day) | Avurudu |

## How they get their data

The app writes a small, already-translated **snapshot** whenever content or the language changes ([app/src/widgets/snapshot.ts](../app/src/widgets/snapshot.ts)):

- Android: SharedPreferences `hiru_widget` → `snapshot`, written by [`WidgetBridgePlugin.java`](../app/android/app/src/main/java/lk/hirutv/calendar/widget/WidgetBridgePlugin.java).
- iOS: App Group `group.lk.hirutv.calendar` → `snapshot`, written by `WidgetBridgePlugin` in [CapacitorView.swift](../app/ios/App/App/CapacitorView.swift).

Widgets work out "today" from the phone's clock themselves, so they turn over at midnight without the app running. Before the app has been opened once they show the date only.

Refresh:

- **Android:** an alarm just after midnight, plus phone restart, clock, time zone and language changes. The Avurudu widget also updates every 30 minutes.
- **iOS:** an hourly timeline; the app reloads the widgets whenever it writes a new snapshot.

Tapping a widget opens `hirucalendar://open/<screen>`, handled in [WidgetSync.tsx](../app/src/widgets/WidgetSync.tsx) (only calendar, events, programs and avurudu are accepted).

## Android

Nothing extra to set up: the widgets are part of the app module (plain `AppWidgetProvider` + `RemoteViews`, no extra libraries).

To test, run the app on a phone once, then long-press the home screen → Widgets → Hiru Calendar.

## iOS (on the Mac, once)

The App target is already done: the plugin lives in `CapacitorView.swift`, the URL scheme is in `Info.plist`. The widget extension must be added in Xcode:

1. `cd app && npm run ios` (builds, syncs and opens Xcode).
2. **File → New → Target… → Widget Extension.**
   - Product name: `HiruWidgets`.
   - Untick "Include Live Activity" and "Include Configuration App Intent".
   - Activate the scheme when asked.
3. Delete the Swift files Xcode generated in the new `HiruWidgets` folder (keep its `Info.plist` and `Assets.xcassets`). Then drag [app/ios/HiruWidgets/HiruWidgets.swift](../app/ios/HiruWidgets/HiruWidgets.swift) into that group, ticking only the **HiruWidgets** target.
   Copy the folder `app/ios/HiruWidgets/HiruLogo.imageset` into the extension's `Assets.xcassets` (in Finder, or drag it onto the asset catalog in Xcode). The widgets show the Hiru logo from it; without it the logo is simply left out.
4. Add the App Group to **both** targets:
   - **App** target: Signing & Capabilities → + Capability → **App Groups** → add `group.lk.hirutv.calendar`.
   - **HiruWidgets** target: the same group.
5. HiruWidgets target → General: set the minimum iOS version to 16.0 or later (the App can stay lower) and the same version and build numbers as the App.
6. Run the App on a device or simulator, open it once, then add the widgets from the home screen. The Today widget comes in small, medium and large; medium and large show the reader's lagna once they've picked one in the Lagna tab. Xcode 15 or later is needed (the widgets use the iOS 17 container background and fall back on iOS 16).

If the app logs "App Group … is not set up", step 4 is missing for the App target.

## Changing the widgets

- New data: add a field in `snapshot.ts` and read it in `WidgetData.java` and `HiruWidgets.swift`. Don't rename or remove fields: an older app can still be installed with newer widgets after an update and the other way round.
- Android looks: `res/layout/widget_*.xml`, colours in `res/values/widget_colors.xml` (and `values-night` for dark mode). The month grid layout is generated (7 weekday labels, 42 cells); keep the ids `wd_0…6` and `cell_0…41`.
