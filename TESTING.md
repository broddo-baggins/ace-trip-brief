# Testing

## The self-test inside the page

Opened with `#selftest` at the end of the address, the page walks its whole flow and every listed reaction by dispatching real clicks. After each step it checks the expected state, then writes `SELFTEST PASS` or `SELFTEST FAIL: <step>` into the element `#selftest-result`. Any console error also fails it. Without `#selftest` the test does nothing.

- Size: 463 checks.
- It runs on Chrome's virtual clock with a 20 second budget and takes about 16 seconds.

## Run it

```
sh tests/selftest.sh
```

Needs Chrome and Node 22 or later. It runs these sizes and prints one line each:

| Size | How |
|---|---|
| 1440 x 900, 1280 x 720, 1024 x 768 | headless Chrome |
| 390 x 844 phone, light and dark | exact viewport through Chrome's debugging interface (`tests/selftest-viewport.mjs`) |

Why the phone size runs differently: headless Chrome widens any window under 500 px to 500 px, so a plain `--window-size=390,844` really tests 500 px.

Last run, 5 Dec 2026, on `v1.2`: all five pass.

## Other checks made before each release

- One outside address in the file, the visit counter (see README): it is used on the live link only, never from disk and never in a test run. No other `http` in any `src`, `href` or `url()`, no `@import`, no `fetch`.
- The pictures are unchanged from the release before, compared by hash.
- File size under 1.5 MB.

## What is not covered

- No real person has used it: no first-time user test and no timing.
- No real phone, no Safari or Firefox, no screen reader pass.
- Motion was judged from frozen frames, not watched live.
- In a very short window (568 px high) the "Walk me through" check fails. Not fixed.
