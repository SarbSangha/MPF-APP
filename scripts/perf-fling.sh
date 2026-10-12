#!/usr/bin/env bash
# Listing scroll test for docs/performance.md: 37 flings through /projects/all, frame stats from gfxinfo.
#   bash scripts/perf-fling.sh staging [runs]   release build (in.mypropertyfact.app.staging)
#   bash scripts/perf-fling.sh dev [runs]       dev client; Metro must serve production JS (--no-dev --minify)
# Run it on a freshly booted emulator or phone: an emulator that has been up for hours under memory
# pressure reports 3-4x the jank for the same build. Run 0 warms the page cache and is not reported.
# A run is valid only if it prints "project-card-N -> project-card-M".
export MSYS_NO_PATHCONV=1
case "$1" in
  staging) P=in.mypropertyfact.app.staging; SCH=mypropertyfact-staging ;;
  dev) P=in.mypropertyfact.app.dev; SCH=mypropertyfact-dev ;;
  *) echo "usage: perf-fling.sh staging|dev [runs]"; exit 1 ;;
esac
RUNS="${2:-3}"
card() {
  for _ in 1 2 3 4 5; do
    c=$(adb shell "uiautomator dump /sdcard/u.xml >/dev/null 2>&1; cat /sdcard/u.xml" | grep -o 'project-card-[0-9]*' | tail -1)
    [ -n "$c" ] && { echo "$c"; return; }
    sleep 2
  done
  echo none
}
for r in $(seq 0 "$RUNS"); do
  adb shell am force-stop $P; sleep 1
  if [ "$1" = dev ]; then
    adb shell am start -a android.intent.action.VIEW -d "$SCH://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081" $P >/dev/null 2>&1; sleep 15
  else
    adb shell am start -n $P/.MainActivity >/dev/null 2>&1; sleep 6
  fi
  start=none
  for _ in 1 2 3; do
    adb shell am start -a android.intent.action.VIEW -d "$SCH://projects/all?sort=price-high" $P >/dev/null 2>&1; sleep 8
    start=$(card); [ "$start" != none ] && break
  done
  adb shell dumpsys gfxinfo $P reset >/dev/null
  # 80 ms swipes: shorter ones are sometimes read as a tap and open a project
  for _ in $(seq 1 37); do adb shell input swipe 540 1700 540 500 80; sleep 0.7; done
  out=$(adb shell dumpsys gfxinfo $P | grep -E "Total frames|Janky frames:|50th percentile|90th percentile|99th percentile" | sed 's/ percentile//; s/Total frames rendered/frames/; s/Janky frames/janky/' | tr '\n\r' '  ')
  end=$(card)
  [ "$r" -gt 0 ] && echo "run $r: $out| $start -> $end"
done
