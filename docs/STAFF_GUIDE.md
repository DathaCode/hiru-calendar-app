# Hiru Calendar: staff guide

How to keep the app's content up to date. No coding needed: everything happens in the admin panel.

**Admin panel:** https://d1393au3mp4bve.cloudfront.net (use Chrome or Edge on a computer)

## 1. Signing in

- You receive an email with a temporary password. Sign in with your email address and set a new password.
- **Editors** can add and change content. **Publishers** can also press **Publish** and send push notifications.
- Need an account? Ask the app developer. They run `npm run create-user -- name@hirutv.lk editors` (or `publishers`).

## 2. The golden rule: Save, then Publish

Changes you save are **drafts**. Phones see nothing until a publisher opens **Publish** and presses the button.

1. Make your changes on any page and press **Save**.
2. Open **Publish**. It lists every file that will change (for example "Lagna predictions 2026-12-29" or "Events").
3. Check the list and press **Publish**. Phones pick up the change within about 5 minutes, the next time the app is opened.

You can publish as often as you like. Only the files that changed are sent to phones.

## 3. Daily: Lagna predictions (අද දවසේ ලග්න පලාපල)

Do this every day, ideally the evening before.

1. Open **Lagna predictions**. Pick the day (today is selected; the strip shows how many of the 12 are written for each day).
2. For each lagna:
   - choose the tone: **හිතකර** (favourable), **අභියෝගාත්මක** (challenging) or **අවදානම්** (risky);
   - write the prediction in Sinhala (two to four sentences is ideal);
   - optionally add the lucky colour and lucky number.
3. Optional: **Add English & Tamil** shows boxes for the other languages. If they are left empty, Tamil and English readers see the Sinhala text.
4. **Save**, then **Publish**.

Good to know:
- The app shows a day from **3 days before to 7 days after**, so you can write up to a week ahead.
- A lagna left empty doesn't appear in the app for that day.
- Write your own predictions. Never copy text from other websites, newspapers or apps.

## 4. Program line-up

1. Open **Program line-up**, choose the channel and the week.
2. Click a day, then add slots (start time, title, optional end time, description and image), or use **Copy to next day** to repeat a day.
3. For a full week at once, use **Import CSV / Excel**. Download the **Template** first; one row per program.
4. **Save** each day, then **Publish**.

The app shows yesterday to 30 days ahead. Times are Sri Lanka time, 24-hour (19:30 = 7:30 PM).

## 5. Events

1. Open **Events** → **Add event**.
2. Fill in the date (and time if known), the title in English (Sinhala and Tamil optional), the venue, and which channel presents it.
3. Add a poster image (JPEG, PNG or WebP under 5 MB) and a tickets link if there is one.
4. Tick **Featured** to show it as the big banner at the top of the Events tab.
5. **Save**, then **Publish**. Events disappear from the app 30 days after they end.

Example: *The 70s Show Ft. ABBA & Baccara, presented by Gold FM, Saturday 19 December 2026, Havelock Sports Ground, Colombo.*

## 6. Push notifications (publishers)

1. Open **Push notifications**.
2. Pick a topic (Events, Programs, Avurudu, Holidays). Only people who turned that topic on receive it.
3. Write a short title and message in English (Sinhala and Tamil recommended; each person gets their own language).
4. Choose what opens when they tap it (for example an event, or the Lagna tab).
5. **Send now**, or schedule a date and time. Scheduled pushes can be cancelled from the history list.

Use pushes sparingly: one or two a week at most, or people turn them off.

## 7. Once a year

- **Holidays & Poya**: enter the next year's days from the government gazette as soon as it is published (usually in the second half of the year), then publish. The app shows a year only when its holidays are published.
- **Avurudu Nekath**: enter the year's Nekath times when they are announced (usually by February). Tick **Countdown to this time** on the main moment (the dawn of the New Year). Then publish.

## 8. Channels

**Channels** holds the TV and FM channel names, logos, colours and live-stream links. Change it only when a channel is added or rebranded. Never change a channel's id once it is published.

## Problems?

- **"Not saved"** with a red message: the message says which field is wrong (for example a date in the wrong format).
- **The app doesn't show my change**: check it was published, then close the app fully and reopen it (or pull down to refresh).
- Anything else: contact the app developer.
