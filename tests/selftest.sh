#!/bin/sh
# Runs the prototype's six built-in self-test runs in headless Chrome.
# Usage: sh tests/selftest.sh        (from the repository root; needs Chrome and Node 22 or later)
# Laptop size (1440 x 900) runs with --dump-dom. Phone size (390 x 844) runs at an exact viewport
# through Chrome's debugging interface, because headless Chrome widens any window under 500 px to 500 px.
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PORT="${PORT:-9333}"
cd "$(dirname "$0")/.." || exit 2
fail=0
for run in "" "=trip" "=metrics" "=summary" "=pick" "=finish"; do
  out=$("$CHROME" --headless=new --disable-gpu --window-size=1440,900 --virtual-time-budget=20000 \
    --dump-dom "file://$PWD/index.html#selftest$run" 2>/dev/null | grep -oE 'id="selftest-result"[^>]*>[^<]*' | sed 's/.*>//' | cut -c1-200)
  echo "${run:-=main} 1440x900  $out"
  case "$out" in *"SELFTEST PASS"*) ;; *) fail=1 ;; esac
done
PROFILE=$(mktemp -d)
"$CHROME" --headless=new --disable-gpu --remote-debugging-port=$PORT --user-data-dir="$PROFILE" about:blank >/dev/null 2>&1 &
pid=$!
sleep 3
for scheme in light dark; do
  for run in "" trip metrics summary pick finish; do
    out=$(node tests/selftest-viewport.mjs $PORT 390x844m 20000 $scheme $run 2>&1)
    echo "$out"
    case "$out" in *"SELFTEST PASS"*) ;; *) fail=1 ;; esac
  done
done
kill $pid 2>/dev/null
rm -rf "$PROFILE"
[ $fail -eq 0 ] && echo "ALL PASS" || echo "SOME FAILED"
exit $fail
