#!/bin/bash
# Builds dist/chadd-pahaad.apk without Gradle.
# Needs: node + esbuild, a JDK, python3-pil, and Android's aapt, dx (dalvik-exchange), zipalign and apksigner
# (Ubuntu: apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java, or any Android SDK).
#   ANDROID_JAR  android.jar with resources, for aapt (default: Ubuntu's android-23)
#   API_JAR      android.jar of a recent API level, for javac (default: ANDROID_JAR)
#   KEYSTORE, KEYPASS_FILE  signing key. Without them a throwaway key is made, and such a build cannot update another one.
set -euo pipefail; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
cd "$(dirname "$0")/.."
ANDROID_JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}; API_JAR=${API_JAR:-$ANDROID_JAR}
B=$(mktemp -d); trap 'rm -rf "$B"' EXIT
mkdir -p dist "$B"/{www/fonts,www/icons,classes,res/values}
# web files: one bundled script, no service worker (everything is already on the phone)
npx --no-install esbuild js/main.js --bundle --minify --format=iife --target=chrome94 --legal-comments=none --log-level=warning --outfile="$B/www/game.js"
sed -e '/rel="manifest"/d' -e 's#<script type="module" src="js/main.js"></script>#<script src="game.js"></script>#' index.html > "$B/www/index.html"
grep -q 'src="game.js"' "$B/www/index.html"
cp style.css "$B/www/"; cp fonts/*.woff2 "$B/www/fonts/"; cp icons/icon-192.png "$B/www/icons/"; cp -r art "$B/www/art"
# launcher icons
python3 - "$B/res" <<'P'
import sys, os
from PIL import Image
r = sys.argv[1]; full = Image.open('icons/icon-512.png').convert('RGBA'); mask = Image.open('icons/icon-mask-512.png').convert('RGBA')
for n, s in dict(mdpi=48, hdpi=72, xhdpi=96, xxhdpi=144, xxxhdpi=192).items():
    d = f'{r}/mipmap-{n}'; os.makedirs(d); full.resize((s, s), Image.LANCZOS).save(d + '/ic_launcher.png'); f = s * 108 // 48; mask.resize((f, f), Image.LANCZOS).save(d + '/ic_art.png')
d = r + '/mipmap-anydpi-v26'; os.makedirs(d)
open(d + '/ic_launcher.xml', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@mipmap/ic_art"/><foreground android:drawable="@android:color/transparent"/></adaptive-icon>\n')
P
cp android/res/values/*.xml "$B/res/values/"
aapt package -f -0 arsc -m -J "$B" -M android/AndroidManifest.xml -S "$B/res" -I "$ANDROID_JAR" -F "$B/a.apk"
javac -nowarn -Xlint:-options --release 8 -cp "$API_JAR" -d "$B/classes" "$B/app/chaddpahaad/R.java" android/src/app/chaddpahaad/*.java
$(command -v dalvik-exchange || command -v dx) --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/classes"
mkdir "$B/assets"; mv "$B/www" "$B/assets/www"; (cd "$B" && zip -qr a.apk classes.dex assets)
zipalign -f 4 "$B/a.apk" "$B/b.apk"
if [ -z "${KEYSTORE:-}" ]; then
  echo "No KEYSTORE given: signing with a throwaway key"; KEYSTORE="$B/k.jks"; KEYPASS_FILE="$B/p"; echo throwaway > "$KEYPASS_FILE"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass:file "$KEYPASS_FILE" -alias chadd -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Chadd Pahaad test" 2>/dev/null
fi
apksigner sign --ks "$KEYSTORE" --ks-pass "file:$KEYPASS_FILE" --ks-key-alias chadd --out dist/chadd-pahaad.apk "$B/b.apk"; rm -f dist/chadd-pahaad.apk.idsig
apksigner verify --min-sdk-version 26 dist/chadd-pahaad.apk && ls -la dist/chadd-pahaad.apk
zipalign -c 4 dist/chadd-pahaad.apk && [ "$(unzip -v dist/chadd-pahaad.apk resources.arsc | awk '/resources.arsc/{print $2}')" = Stored ] && echo "aligned, resource table uncompressed"
