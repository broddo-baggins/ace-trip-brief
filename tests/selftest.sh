#!/bin/sh
# Runs the prototype's built-in self-test in headless Chrome.
# Usage: sh tests/selftest.sh        (from the repository root; needs Chrome and Node 22 or later)
# Laptop sizes run with --dump-dom. Phone size (390 x 844) runs at an exact viewport
# through Chrome's debugging interface, because headless Chrome widens any window
# under 500 px to 500 px.
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PORT="${PORT:-9333}"
cd "$(dirname "$0")/.." || exit 2
fail=0
for size in 1440,900 1280,720 1024,768; do
  out=$("$CHROME" --headless=new --disable-gpu --window-size=$size --virtual-time-budget=20000 \
    --dump-dom "file://$PWD/index.html#selftest" 2>/dev/null | grep -oE 'id="selftest-result"[^>]*>[^<]*' | cut -c1-200)
  echo "$size  $out"
  case "$out" in *"SELFTEST PASS"*) ;; *) fail=1 ;; esac
done
PROFILE=$(mktemp -d)
"$CHROME" --headless=new --disable-gpu --remote-debugging-port=$PORT --user-data-dir="$PROFILE" about:blank >/dev/null 2>&1 &
pid=$!
sleep 3
for run in "390x844m light" "390x844m dark"; do
  set -- $run
  out=$(node tests/selftest-viewport.mjs $PORT $1 20000 $2 2>&1)
  echo "$out"
  case "$out" in *"SELFTEST PASS"*) ;; *) fail=1 ;; esac
done
kill $pid 2>/dev/null
rm -rf "$PROFILE"
[ $fail -eq 0 ] && echo "ALL PASS" || echo "SOME FAILED"
exit $fail
