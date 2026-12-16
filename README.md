# Ace trip brief: a playable prototype

A product prototype about Ace, an AI browser. The browser keeps a live brief of a trip planned across many open tabs.

**Live: https://broddo-baggins.github.io/ace-trip-brief/**

[![The prototype: a mock browser window with the trip's tabs along the top and a hotel page open. Beside it the trip brief says the hotel starts the night before you land, shows the one paid, unused night, and offers to move check-in to 28 Mar.](docs/hero.png)](https://broddo-baggins.github.io/ace-trip-brief/)

The scene: one person planning two weeks in Japan with 14 tabs open.

The idea: after one yes per trip, the browser keeps a live brief of what is decided, what is open and what conflicts across the trip's tabs.

## How it works

Ace speaks up unasked only when a loss is about to happen: two tabs that disagree, or a free-cancellation date about to pass.

<p align="center">
  <img src="docs/how-it-works.png" width="400" alt="Flowchart. 14 tabs open. You say yes, once per trip. Ace keeps a live trip brief: decided, open, conflicting. Is a loss about to happen? No: Ace stays quiet. Yes: Ace speaks up unasked, for two tabs that disagree or a free-cancellation date about to pass. You fix it, and the brief updates.">
</p>

Three moments on a phone: the question from Ace, a warning, the brief.

![Three phone screenshots of the prototype. First, the question from Ace: "This looks like one trip across 12 tabs. Want Ace to check them against each other?" Second, a warning that the hotel starts the night before the flight lands. Third, the trip brief with 2 conflicts, 4 open and 3 decided.](docs/phone-strip.png)

## What to try

Open the live link, or open `index.html` in Chrome from disk. It is one file and needs no install, no network and no account.

1. Answer "Check my trip" in the first line from Ace.
2. Press "Show me", then "Move check-in to 28 Mar". The hotel decision comes next: Ace's pick with its reason, the three hotels priced for the same 4 nights, and a Choose button that says what it does ("Parks the other two tabs. Nothing is booked."). Undo puts things back.
3. Press "Walk me through" in the dark bar at the top ("Guide" on a phone). It leads you step by step.
4. Change the flight date on the flights tab, or close a hotel tab. Watch the brief react.
5. Choose a hotel, close the brief, then press "Jump to 22 Mar". The cancellation warning shows.
6. Open the folded row at the foot of the brief and press "Take it with you": a day-by-day trip sheet with Save as PDF, Copy as text and Add to calendar.
7. Reload the page any time after the yes. The trip comes back as you left it. "Your trips" is the link at the foot of the brief.
8. Press "Build notes" for the notes for engineers. Its second view, "What Ace records", shows the events, the funnel and the north star for your visit. "Restart" starts over.

## What it is, and is not

- A simulation on mock data. No real AI runs in it, and nothing you do or type on the page leaves it. The live link counts visits: see "Visit counter" below.
- A mock browser window, not Ace itself. Ace was not installed or run for this work; what is said about it comes from its public pages.
- The 12 pictures are generated. Real site names appear only as text, including in the mock address bars. There are no real logos and no libraries. The only outside address is the visit counter.

## Tests

The page carries its own test: 860 checks in six runs that walk the whole flow with real clicks. Last run, 16 Dec 2026, on `v1.4`: all eighteen runs pass from disk. That is the six runs at 1440 x 900, and the same six at a 390 x 844 phone size in light and in dark. See [TESTING.md](TESTING.md).

```
sh tests/selftest.sh
```

Needs Chrome and Node 22 or later.

## Visit counter

The live link adds 1 to a plain counter when the page is opened, and when a visit first reaches each of nine steps (said yes, brief opened, a conflict fixed, the Doc step, the calendar, the trip sheet, a way out of the sheet, Build notes, the guide). Each counter is the download count of a 43-byte file in this repository's `counters` release, on GitHub, where the page is already hosted. No cookies, no id, nothing about the visitor, nothing from the page. It is off when the file is opened from disk and in test runs. To leave your own visits out, open the link once with `#nocount` at the end.

## Versions

- `v1.4` (16 Dec 2026): a simpler hotel decision. After the check-in fix the hotel decision comes first, with Ace's pick and the plain reason for it. The three hotels are priced for the same 4 nights, and a missing price is said and can be typed in. Ace's pick, your selection and keyboard focus each look different. The Choose button stays in view and says it parks the other tabs and books nothing. The tabs a conflict came from are marked. The Doc block has a Remove button. Focus stays on a control after each action. This is the live version.
- `v1.3.2` (6 Dec 2026): on a phone the top bar fits at the end of the demo; "What Ace records" lists its numbers without bars; the first warning comes about 2 seconds after the yes.
- `v1.3.1` (6 Dec 2026): an empty inline page icon, so the browser asks the host for nothing but the page.
- `v1.3` (6 Dec 2026): a summary line under the trip's name; the trip is saved and comes back after a reload; "Take it with you" (trip sheet, PDF, text, calendar); "What Ace records" in Build notes; the visit counter also counts steps reached.
- `v1.2` (5 Dec 2026): the live link counts visits (see above). The prototype itself is unchanged.
- `v1.1` (5 Dec 2026): every amount Ace states leads with the reader's own currency (pounds in this scene), marked "about", with the page's own price beside it.
- `v1.0` (5 Dec 2026): the first version.

## Licence

All rights reserved. See [LICENSE](LICENSE).
