# Ace trip brief: a playable prototype

A product prototype about Ace, an AI browser. Many open tabs become one trip you can see, and what does not fit shows as a gap.

**Live: https://broddo-baggins.github.io/ace-trip-brief/**

[![The prototype: a mock browser window. A trip stands as a row of pictures in date order: a plane window with the word You, under it an empty hotel bed marked about £119, then a gap, then the hotel room, Kyoto, Osaka and Tokyo. Ace says "On Saturday night this bed is empty." and offers "Start it on Sunday".](docs/hero.png)](https://broddo-baggins.github.io/ace-trip-brief/)

The scene: one person planning two weeks in Japan with 14 tabs open.

The idea: after one yes per trip, the browser lays the tabs out in date order. Two facts that do not fit do not touch, so a problem is seen before it is read.

## How it works

Ace speaks up unasked only when a loss is about to happen: a paid night nobody sleeps in, or a free-cancellation date about to pass.

<p align="center">
  <img src="docs/how-it-works.png" width="400" alt="Flowchart. 14 tabs open. You say yes, once per trip. Ace lays the trip out in date order: Fly, then a gap, then Tokyo, Kyoto and Osaka. Is a loss about to happen? No: Ace stays quiet. Yes: Ace speaks up unasked, for a paid night nobody sleeps in or a free-cancellation date about to pass. One press fixes it, and the trip updates.">
</p>

Three moments on a phone: the question, the empty night, the three hotels.

![Three phone screenshots of the prototype. First, the open tabs as pictures around the question "12 of these look like one trip." Second, "On Saturday night this bed is empty.", with the plane and the empty bed side by side under one Saturday. Third, three hotels with price, minutes from the airport and complaint on the same rows, one marked as Ace's pick.](docs/phone-strip.png)

## What to try

Open the live link, or open `index.html` in Chrome from disk. It is one file and needs no install, no network and no account.

1. Press "Let Ace read them". Your mail and bank stay shut.
2. One Saturday holds two things: you in the air, and an empty bed for about £119. Press "Start it on Sunday". The gap closes, and the date changes on the Booking.com tab too. Undo puts it back. Or press "That's not right" on the empty bed: Ace asks one short question, and your answer stands.
3. Press "Choose the hotel". Three hotels, the same 4 nights, the same three rows. Ace's pick says why. Nothing is chosen for you, and a price Ace could not read is said, not guessed. "That's not right" takes the pick away, and Ace will not pick again (on a phone it is in "Ask Ace").
4. Press "Stay here", then "Now the trains". The pass is drawn to scale: what you use, and what you never use.
5. Press any picture or tab. It opens its page, the fact is lit up, and Ace has one line about that page. "Ask Ace" opens the side panel there too. On the Skyscanner page you can change the day you fly: the gaps, the prices and the plan follow.
6. Open the Kyoto picture on the finished trip. The blog says four nights, the Doc says three. Settle it there.
7. "Put it in my Doc" shows the exact block first. It follows every change while it is open. What you approve stays as it is, until you approve a new one. "Take it along" makes a day-by-day trip sheet: PDF, plain text or a calendar file.
8. After choosing a hotel, press "Jump to 22 Mar" in the line at the foot. The cancellation warning shows on the hotel's picture.
9. "Walk me through" shows the first three steps, with Back and Next, and then stops. "Build notes" says what each part does and never does; its second view, "What Ace records", shows the events of your visit.
10. Reload the page any time after the yes. The trip comes back as you left it. "Restart" starts over.

## What it is, and is not

- A simulation on mock data. No real AI runs in it, and nothing you do on the page leaves it. The live link counts visits: see "Visit counter" below.
- A mock browser window, not Ace itself. Ace was not installed or run; what is said about it comes from its public pages.
- The 16 pictures are generated. Real site names appear only as text, including in the mock address bars. There are no real logos and no libraries. The only outside address is the visit counter.

## Tests

`tests/` walks the page with real mouse, touch and keyboard presses in Chrome: 12,841 checks in 141 runs, on laptop, tablet and phone sizes, light and dark. Last run, 29 Dec 2026, on `v2.0.2`: all pass from disk. See [TESTING.md](TESTING.md).

```
zsh tests/run.sh
```

Needs zsh, Chrome and Node 22 or later. It has only been run on a Mac.

## Visit counter

The live link adds 1 to a plain counter when the page is opened, and when a visit first reaches each of nine steps (said yes, Ask Ace opened, the dates fixed, the Doc step, the calendar file, the trip sheet, a way out of the sheet, Build notes, the walk through). Each counter is the download count of a 43-byte file in this repository's `counters` release, on GitHub, where the page is already hosted. No cookies, no id, nothing about the visitor, nothing from the page. It is off when the file is opened from disk and in test runs. To leave your own visits out, open the link once with `#nocount` at the end.

## Versions

- `v2.0.2` (29 Dec 2026): the browser's Back closes what is on top (a tab, Ask Ace, Build notes, the trip sheet, the walk through, the last free day) and leaves you where you were. "Walk me through" is three plain steps with Back and Next, on a phone too.
- `v2.0.1` (28 Dec 2026): every amount stands whole beside Ask Ace, and the empty night fits a resized window and a phone held sideways.
- `v2.0` (28 Dec 2026): 14 open tabs become a row of pictures in date order, and two facts that do not fit do not touch.
- `v1.4` (16 Dec 2026): three hotels are priced for the same 4 nights, with Ace's pick and the plain reason for it.
- `v1.3.2` (6 Dec 2026): the top bar fits on a phone, and "What Ace records" lists its numbers as text.
- `v1.3.1` (6 Dec 2026): the browser asks the host for nothing but the page.
- `v1.3` (6 Dec 2026): the trip comes back after a reload, and can be taken along as a PDF, plain text or a calendar file.
- `v1.2` (5 Dec 2026): the live link counts visits.
- `v1.1` (5 Dec 2026): every amount Ace states leads with pounds, marked "about", with the page's own price beside it.
- `v1.0` (5 Dec 2026): after one yes, Ace keeps a brief of what is decided, what is open and what conflicts across the tabs.

## Licence

All rights reserved. See [LICENSE](LICENSE).
