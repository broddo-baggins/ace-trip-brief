# Testing

## The self-test inside the page

Opened with `#selftest` at the end of the address, the page walks its whole flow and every listed reaction by dispatching real clicks. After each step it checks the expected state, then writes `SELFTEST PASS` or `SELFTEST FAIL: <step>` into the element `#selftest-result`. Any console error also fails it. Without `#selftest` the test does nothing.

- Size: 691 checks in four runs. `#selftest` is the main flow (about 16 seconds). `#selftest=trip` covers the saved trip, the calendar and the trip sheet. `#selftest=metrics` covers What Ace records, a privacy check on every recorded value, and the visit counter with made-up settings. `#selftest=summary` covers the summary line. The last three take 2 to 4 seconds each.
- Each run is on Chrome's virtual clock with its own 20 second budget.

## Run it

```
sh tests/selftest.sh
```

Needs Chrome and Node 22 or later. It runs these sizes and prints one line each:

| Size | How |
|---|---|
| 1440 x 900: all four runs | headless Chrome |
| 390 x 844 phone: all four runs, light and dark | exact viewport through Chrome's debugging interface (`tests/selftest-viewport.mjs`) |

Why the phone size runs differently: headless Chrome widens any window under 500 px to 500 px, so a plain `--window-size=390,844` really tests 500 px.

Last run, 6 Dec 2026, on `v1.3.1`: all twelve pass from disk, and all four runs pass on the live link at 1440 x 900.

## Other checks made before each release

- One outside address in the file, the visit counter (see README): it is used on the live link only, never from disk and never in a test run (the test checks this with made-up settings, and checks that the two settings name this page's own counter and host). No other `http` in any `src`, `href` or `url()`, no `@import`, no `fetch`.
- The pictures are unchanged from the release before, compared by hash.
- File size under 1.5 MB.

## What is not covered

- No real person has used it: no first-time user test and no timing.
- No real phone, no Safari or Firefox, no screen reader pass.
- Motion was judged from frozen frames, not watched live.
- No real calendar app has opened the calendar file, and no real printer or PDF viewer the trip sheet.
- In a very short window (568 px high) the "Walk me through" check fails. Not fixed.
