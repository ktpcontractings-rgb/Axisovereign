#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}"
GRADLE_HOME="$HOME/gradle-8.9"
ARCHIVE="$HOME/Downloads/gradle-8.9-bin.zip"
if [ ! -x "$GRADLE_HOME/bin/gradle" ]; then
  mkdir -p "$HOME/Downloads"
  curl -fL --retry 3 https://services.gradle.org/distributions/gradle-8.9-bin.zip -o "$ARCHIVE"
  curl -fL --retry 3 https://services.gradle.org/distributions/gradle-8.9-bin.zip.sha256 -o "$ARCHIVE.sha256"
  echo "$(cat "$ARCHIVE.sha256")  $ARCHIVE" | sha256sum -c -
  unzip -q "$ARCHIVE" -d "$HOME"
fi
"$GRADLE_HOME/bin/gradle" --no-daemon wrapper --gradle-version 8.9
./gradlew --no-daemon :app:assembleDebug :app:lintDebug
sha256sum app/build/outputs/apk/debug/app-debug.apk
