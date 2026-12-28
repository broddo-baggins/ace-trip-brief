#!/bin/zsh
# The self-test. Starts its own headless Chrome (own profile folders, free ports), walks the page by real presses,
# writes the result, and stops only the Chrome it started. Nothing is installed, nothing leaves the machine.
#
#   tests/run.sh                          the page beside this folder, every run
#   tests/run.sh path/to/index.html       another page
#   tests/run.sh page.html look,undo      only the runs whose name starts with one of these words
#
# Last line: SELFTEST PASS, or SELFTEST FAIL: <n> checks. Exit code 0 or 1.
# Result: a temporary folder, named in the last lines: results.md, results.json and the pictures of what failed. Another place: OUT=<folder>
setopt null_glob
here="${0:A:h}"
page="${1:-${here:h}/index.html}"; page="${page:A}"; only="${2:-}"
chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[[ -f "$page" ]] || { echo "SELFTEST FAIL: no page at $page"; exit 1; }
[[ -x "$chrome" ]] || { echo "SELFTEST FAIL: Chrome not found, set CHROME"; exit 1; }

# above a load of 100 it waits, and says so. NOWAIT=1 runs anyway: every run but "real" is on a stepped clock
load(){ sysctl -n vm.loadavg 2>/dev/null | awk '{print int($2)}'; }
for k in {1..60}; do l=$(load); { (( ${l:-0} <= 100 )) || [[ -n "$NOWAIT" ]]; } && break; echo "the machine's load is $l, above 100: waiting (NOWAIT=1 runs anyway)"; sleep 15; done

tmp=$(mktemp -d "${TMPDIR:-/tmp}/selftest.XXXXXX"); pids=(); ports=()
# only the Chrome started here is stopped. The temporary folder is left for the system to clear: this script deletes nothing.
stop(){ for p in $pids; do kill $p 2>/dev/null; done; }
trap stop EXIT INT TERM
# the page is copied first, so a page that is being edited cannot change under the test
cp "$page" "$tmp/page.html"
for i in 1 2 3; do
  "$chrome" --headless=new --remote-debugging-port=0 --user-data-dir="$tmp/profile$i" --no-first-run --no-default-browser-check \
    --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows \
    --disable-extensions --disable-sync --disable-background-networking --hide-scrollbars --force-color-profile=srgb about:blank >/dev/null 2>&1 &
  pids+=($!)
done
for i in 1 2 3; do
  for k in {1..100}; do [[ -s "$tmp/profile$i/DevToolsActivePort" ]] && break; sleep .1; done
  [[ -s "$tmp/profile$i/DevToolsActivePort" ]] || { echo "SELFTEST FAIL: Chrome $i did not start"; exit 1; }
  ports+=($(head -1 "$tmp/profile$i/DevToolsActivePort"))
done
export OUT="${OUT:-$tmp/result}"
PORTS="${(j:,:)ports}" ONLY="$only" PAGE_NAME="$page" node "$here/selftest.js" "$tmp/page.html"
exit $?
