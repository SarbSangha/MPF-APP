#!/usr/bin/env bash
# Runs every Maestro flow, each from a cold start.
#   bash scripts/e2e.sh                 all flows in .maestro/
#   bash scripts/e2e.sh blog login      only flows whose file name contains one of these words
#
# Why not `maestro test .maestro`: on this setup Maestro's stopApp/killApp do not stop the
# development build, so one flow's state (scroll position, open screens, signed-in account) leaks
# into the next. Here adb force-stops the app before each flow.
# Needs: emulator running, Metro running (npm start), `adb reverse tcp:8081 tcp:8081`.
export MSYS_NO_PATHCONV=1 MAESTRO_CLI_NO_ANALYTICS=1
APP_ID="${APP_ID:-in.mypropertyfact.app.dev}"
MAESTRO="${MAESTRO:-maestro}"
command -v "$MAESTRO" >/dev/null 2>&1 || MAESTRO="/f/Android/maestro/bin/maestro.bat"
cd "$(dirname "$0")/.." || exit 1
adb reverse tcp:8081 tcp:8081 >/dev/null 2>&1

passed=0; failed=0; failures=""
for flow in .maestro/*.yaml; do
  name=$(basename "$flow" .yaml)
  [ "$name" = config ] && continue
  if [ $# -gt 0 ]; then
    match=0; for word in "$@"; do case "$name" in *"$word"*) match=1 ;; esac; done
    [ $match -eq 1 ] || continue
  fi
  adb shell am force-stop "$APP_ID"
  if "$MAESTRO" test -e APP_ID="$APP_ID" "$flow" > "/tmp/e2e-$name.log" 2>&1; then
    passed=$((passed + 1)); echo "PASS  $name"
  else
    failed=$((failed + 1)); failures="$failures $name"
    echo "FAIL  $name  ($(tr -d '\r' < "/tmp/e2e-$name.log" | grep -E 'Assertion|not found' | tail -1 | cut -c1-120))"
  fi
done
echo "$passed passed, $failed failed${failures:+:$failures}"
[ $failed -eq 0 ]
