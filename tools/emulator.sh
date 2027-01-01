#!/bin/bash
# Installs dist/chadd-pahaad.apk in a fresh Android emulator, holds the gas pedal, and checks that the car moved. Needs an Android SDK.
set -uo pipefail; cd "$(dirname "$0")/.."; API=${API:-34}; B="$ANDROID_HOME/cmdline-tools/latest/bin"; export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH" ANDROID_AVD_HOME="${ANDROID_AVD_HOME:-$HOME/.android/avd}"
IMG="system-images;android-$API;google_apis;x86_64"; yes | "$B/sdkmanager" "$IMG" emulator platform-tools > /dev/null; mkdir -p "$ANDROID_AVD_HOME"; echo no | "$B/avdmanager" create avd -f -n cp -k "$IMG" -d pixel_6 > /dev/null
# swangle = ANGLE. The older swiftshader_indirect renderer draws this game's colours wrongly.
emulator -avd cp -no-window -no-audio -no-boot-anim -no-snapshot -gpu ${GPU:-swangle_indirect} -memory 4096 -cores 4 > dist/emulator.txt 2>&1 & EM=$!; trap 'kill $EM 2>/dev/null' EXIT
timeout 300 adb wait-for-device; for i in $(seq 100); do [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 3; done
adb shell wm size 540x1200; adb shell wm density 210 # small, because an emulator draws on the CPU
adb shell settings put system accelerometer_rotation 1; adb shell settings put secure immersive_mode_confirmations confirmed
echo "WebView: $(adb shell dumpsys package com.google.android.webview | grep -m1 versionName)"; adb install -r dist/chadd-pahaad.apk || exit 1
adb logcat -c; adb shell am start -W -n app.chaddpahaad/.MainActivity
for i in $(seq 60); do adb logcat -d -s ChaddPahaad:* AndroidRuntime:E > dist/log.txt; grep -q READY dist/log.txt && break; sleep 3; done
tail -20 dist/log.txt; grep -q READY dist/log.txt || { adb exec-out screencap -p > dist/failed.png; echo "FAIL: the game never became ready"; exit 1; }
sleep 4; adb exec-out screencap -p > dist/1-title.png; read W H < <(python3 -c "from PIL import Image; print(*Image.open('dist/1-title.png').size)"); echo "screen $W x $H"
tap() { adb shell input tap $((W * $1 / 1000)) $((H * $2 / 1000)); }
# wait for a line in the game's log: said "text" seconds
said() { for i in $(seq $(($2 * 2))); do adb logcat -d -s ChaddPahaad:* | grep -q "$1" && return 0; sleep 0.5; done; return 1; }
T=$SECONDS; tap 220 810; said "SCREEN drive" 40 || { echo "second tap"; tap 220 810; sleep 20; echo "150 ms press"; X=$((W * 220 / 1000)); Y=$((H * 810 / 1000)); adb shell input swipe $X $Y $X $Y 150; sleep 20; adb shell input keyevent BACK; sleep 10; adb shell dumpsys window | grep -i "mCurrentFocus"; adb shell dumpsys input | grep -i -A6 "InboundQueue\|OutboundQueue\|WaitQueue" | head -30; adb logcat -d -s ChaddPahaad:* | tail -120; adb exec-out screencap -p > dist/failed.png; echo "FAIL: a tap on Drive did not start the game in 90 s"; exit 1; }
echo "Drive answered after $((SECONDS - T)) s"; sleep 6; adb exec-out screencap -p > dist/2-start.png
adb shell input swipe $((W * 925 / 1000)) $((H * 850 / 1000)) $((W * 925 / 1000)) $((H * 850 / 1000)) 24000 & sleep 20; adb exec-out screencap -p > dist/3-drive.png; wait %2 2>/dev/null; sleep 1; adb exec-out screencap -p > dist/4-after.png
adb shell input keyevent BACK; said "BACK on drive" 60 || { adb logcat -d -s ChaddPahaad:* | tail; echo "FAIL: the back button was not answered"; exit 1; }; sleep 4; adb exec-out screencap -p > dist/5-back.png
adb logcat -d -s ChaddPahaad:* AndroidRuntime:E > dist/log.txt; tail -15 dist/log.txt; adb shell pidof app.chaddpahaad > /dev/null || { echo "FAIL: the app is no longer running"; exit 1; }
adb shell dumpsys gfxinfo app.chaddpahaad | grep -m4 -i "frames\|percentile" || true
M=$(grep -o 'BACK on drive at [0-9]*' dist/log.txt | grep -o '[0-9]*$' | tail -1); echo "drove to ${M:-0} m"; [ "${M:-0}" -gt 4 ] || { echo "FAIL: holding the gas pedal did not drive"; exit 1; }
python3 - <<'P' || exit 1
from PIL import Image, ImageChops
a, b = [Image.open(f'dist/{n}.png').convert('RGB').resize((160, 72)) for n in ('2-start', '3-drive')]; d = sum(sum(p) for p in ImageChops.difference(a, b).getdata()) / (160 * 72 * 3); print('picture changed by', round(d, 1))
import base64, io
for n in ('1-title', '2-start', '3-drive', '5-back'):
    o = io.BytesIO(); Image.open(f'dist/{n}.png').convert('RGB').resize((640, 288)).save(o, 'JPEG', quality=60); print(f'THUMB {n}', base64.b64encode(o.getvalue()).decode())
assert d > 6, 'FAIL: holding the gas pedal did not move the picture'
im = Image.open('dist/3-drive.png').convert('RGB'); w, h = im.size; sky = [im.getpixel((int(w * x / 100), int(h * 0.1))) for x in range(70, 86)]; mid = sorted(sky, key=sum)[len(sky) // 2]; print('sky', mid)
assert sum(mid) > 330 and mid[2] >= mid[0], 'FAIL: the sky is not a daylight blue'
P
echo "OK: installed, started, drove, survived the back button"
