# Ace trip brief: a playable prototype

A product prototype about Ace, an AI browser.

The scene: one person planning two weeks in Japan with 14 tabs open. The idea: after one yes per trip, the browser keeps a live brief of what is decided, what is open and what conflicts across the trip's tabs. It speaks up unasked only when a loss is about to happen: two tabs that disagree, or a free-cancellation date about to pass.

## Open it

**Live: https://broddo-baggins.github.io/ace-trip-brief/**

Or open `index.html` in Chrome from disk. It is one file. No install, no network, no account.

## What to try

1. Answer "Check my trip" in the first line from Ace.
2. Press "Walk me through" in the dark bar at the top ("Guide" on a phone). It leads you step by step.
3. Change the flight date on the flights tab, or close a hotel tab, and watch the brief react.
4. "Jump to 22 Mar" shows the cancellation warning, once a hotel is decided and the brief is closed.
5. Open the folded row at the foot of the brief and press "Take it with you": a day-by-day trip sheet with Save as PDF, Copy as text and Add to calendar.
6. Reload the page after saying yes: the trip comes back as you left it. "Your trips" is the link at the foot of the brief.
7. "Build notes" shows the notes for engineers. Its second view, "What Ace records", shows the events, the funnel and the north star for your visit. "Restart" starts over.

## What it is, and is not

- A simulation on mock data. No real AI runs in it, and nothing you do or type on the page leaves it. The live link counts visits: see "Visit counter" below.
- A mock browser window, not Ace itself. Ace was not installed or run for this work; what is said about it comes from its public pages.
- The 12 pictures are generated. Real site names appear only as text, including in the mock address bars. There are no real logos and no libraries. The only outside address is the visit counter.

## Tests

The page carries its own test: 691 checks in four runs that walk the whole flow with real clicks. See [TESTING.md](TESTING.md).

```
sh tests/selftest.sh
```

## Visit counter

The live link adds 1 to a plain counter when the page is opened, and when a visit first reaches each of nine steps (said yes, brief opened, a conflict fixed, the Doc step, the calendar, the trip sheet, a way out of the sheet, Build notes, the guide). Each counter is the download count of a 43-byte file in this repository's `counters` release, on GitHub, where the page is already hosted. No cookies, no id, nothing about the visitor, nothing from the page. It is off when the file is opened from disk and in test runs. To leave your own visits out, open the link once with `#nocount` at the end.

## Versions

- `v1.3.2` (6 Dec 2026): on a phone the top bar fits at the end of the demo; "What Ace records" lists its numbers without bars; the first warning comes about 2 seconds after the yes. This is the live version.
- `v1.3.1` (6 Dec 2026): an empty inline page icon, so the browser asks the host for nothing but the page.
- `v1.3` (6 Dec 2026): a summary line under the trip's name; the trip is saved and comes back after a reload; "Take it with you" (trip sheet, PDF, text, calendar); "What Ace records" in Build notes; the visit counter also counts steps reached.
- `v1.2` (5 Dec 2026): the live link counts visits (see above). The prototype itself is unchanged.
- `v1.1` (5 Dec 2026): every amount Ace states leads with the reader's own currency (pounds in this scene), marked "about", with the page's own price beside it.
- `v1.0` (5 Dec 2026): the first version.

## Licence

All rights reserved. See [LICENSE](LICENSE).
