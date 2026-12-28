# Testing

## The self-test

```
zsh tests/run.sh                          the page, every run
zsh tests/run.sh index.html look,undo     only the runs whose name starts with these words
```

Needs zsh, Chrome and Node 22 or later. It starts its own headless Chrome with its own profile, walks the page, writes the result and closes that Chrome. It installs nothing, and nothing leaves the machine. The last line is `SELFTEST PASS` or `SELFTEST FAIL: n of m checks`; the exit code is 0 or 1.

Last run, 29 Dec 2026, on `v2.0.2`: 12,841 checks in 141 runs, all pass from disk.

| Runs | What they check | Sizes |
|---|---|---|
| `look` | every state: no word cut or covered, contrast 4.5 to 1 measured on the pixels, 44 px for a thumb (32 px high in the prototype's own bar at the foot, and the open tab pages are not measured), at most 25 words from Ace, one main action | 1440 x 900, 1280 x 720, 390 x 844, 360 x 640, light and dark |
| `path` | the whole story by real presses: the question, the empty night, the fix, the hotels, the trains, the trip, the Doc | 1440, 390 |
| `facts` | every number is worked out again from `tests/facts.md`, and the tab a fact names says the same | 1440, 390 |
| `pages` | the 14 tab pages can be read, and each picture has a text | 1440, 390, light and dark |
| `undo` | Undo gives back exactly the state before, step by step and all the way | 1440, 390 |
| `motion` | nothing over 800 ms, nothing goes past its end, pictures do not cross, reduced motion stands still | 1440, 390 |
| `keys` | the keyboard alone: the whole path, focus that is seen and never lost | 1440 |
| `rooms` | Ask Ace, the walk through, Build notes and What Ace records, the last free day, the trip sheet, the calendar file, the trip kept after a reload | 1440, 390, light and dark |
| `more` | Ask Ace on an open tab, the Kyoto question settled on its page, a trip that changes after it went into the Doc, one Saturday in the trip sheet | 1440, 390 |
| `back` | "That's not right" on the empty night and on the pick, and the day of the flight: the pictures, the tabs, the sheet, the calendar file and the Doc follow, and Ace never says the same thing twice | 1440, 1280, 390, 360, light and dark |
| `preview` | the Doc's preview follows every change while it is open; the Doc holds exactly what was on the screen at "Add it", also after later changes and a reload; Undo takes it out in front of you | 1440, 390, light and dark, and 1024 |
| `wide` | every state at the widths between a phone and a laptop, on the narrowest phone and on a low laptop: nothing cut or covered, every button whole and in reach | 744, 768, 820, 900, 1024, 1180, 320 and 1366 x 657, light and dark |
| `wide-notes` | the question with Build notes open beside it: it keeps clear of its button, and every title has room for its longest word | 1440, and four widths from 1380 to 1680 |
| `beside` | the three hotels with Ask Ace open beside them: a night only one hotel has stands whole inside its card, for a night left empty, a night wanted, and a flight on Sunday | every 20 px from 1280 to 1600 |
| `resized` | the empty night while the window changes its size: the words are those of the new size, and none lies on another | six changes, between 720 and 1440 wide |
| `sideways` | the empty night on a phone held sideways: both amounts can be read, nothing cut or covered, also turned upright and back | 844 x 390, 844 x 340, 812 x 375, 932 x 430, light and dark |
| `ways` | the browser's Back and Forward, Ask Ace before there is anything to show, "Forget this trip", the tab named for four nights | 1440, 390 |
| `layer` | each thing that opens over the page (the trip sheet, Ask Ace, Build notes, the walk through, the last free day) and the browser's Back: it closes, the trip and the keyboard are where they were, Forward opens it as it was left; closed any other way, ten times over or by a reload it leaves no step behind; with nothing open Back leaves the page | 1440, 390 |
| `stack` | two and three things open: one Back for each, the last one first, or the one on top where one lies over the other; the page under them stands where it stood | 1440, 390 |
| `top` | a tab opened from inside Ask Ace where Ask Ace lies over it, at three steps of the trip: Back closes Ask Ace first and the screen is seen to change, the next Back closes the tab; the same by X and Escape, with Forward, a reload and ten times over | 390 x 664, 360 x 640, 390 x 844, 1024 x 768 |
| `top-notes` | Build notes over Ask Ace, over a tab, over the trip sheet and over the button the walk through points at: what is on top goes first; side by side, the last one opened | 1440, 1024, 390 |
| `during` | with something open: the calendar file and the PDF, Undo, the walk through along the path, Back and Forward pressed fast, "Forget this trip", Restart; nothing moves a second time after Back | 1440, 390 |
| `walk-path` | "Walk me through" by Next only, by the ringed buttons only, and back to the first step by Back only: the words, the ring on the right button, nothing important covered, each step given to a screen reader once; after the last note nothing is pointed at | 1440, 1024, 768, 390, 360, and dark at 1440 and 390 |
| `walk-ways` | every way off its path: "Not now", "Leave it", "That's not right", a tab, Ask Ace, Build notes, a flight moved, a double press on Next; closed at every step by its X, Escape and the browser's Back; opened when the three steps are done; the number never jumps | 1440, 1024, 768, 390, 360 |
| `walk-tabs` | the walk through over the flight's tab and the hotel's tab: its note never covers the day and the landing, the price and the check-in, also after the page was scrolled; the last note touches no button of the three hotels and stands beside Ace's pick, not on it (768 px wide its edge reaches over it) | 1440 x 900, 1280 x 720, 1920 x 1000, 1024 x 768, 768 x 1024 |
| `walk-keys` | the walk through by the keyboard alone, with reduced motion | 1440, 390 |
| `labels` | a label leaves where it stands and never turns into another | 1440, 390, 1024 |
| `short` | how many presses of Tab to the first buttons | 1440 |
| `count` | the visit counter with made-up settings: one count a step, nothing else in it, never from a file on disk or after `#nocount` | 1440 |
| `real` | the path again on the real clock | 1440, 390 |

All runs but `real` move the page's clock by hand, 1/60 of a second at a time, so motion is measured exactly on a busy machine too.

## Also true of the page

- One outside address in the page, the visit counter (see README). It is used on the live link only.
- File size about 2 MB: 16 pictures and two font weights are inside the file.

## What is not covered

- No test with first-time users, and no timing.
- No real phone, no Safari or Firefox, no screen reader pass.
- Motion was measured and seen in frames, not watched live.
- No real calendar app has opened the calendar file.
- Between 390 and 1280 px, six widths were tested, not every one.
- A window that changes its size while the page is open: only the empty night, in the six changes above, and the three hotels beside Ask Ace.
- A phone held sideways: only the empty night, and not the size of its buttons. The other steps are made for a phone held upright; the question and its button do not fit sideways.
- Back and Forward were tested as history steps, not as a swipe on a real phone.
