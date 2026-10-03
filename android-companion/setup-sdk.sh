#!/usr/bin/env bash
set -euo pipefail
SDK="${ANDROID_HOME:-$HOME/android-sdk}"
DOWNLOAD="$HOME/Downloads/commandlinetools-linux-15859902_latest.zip"
mkdir -p "$SDK/cmdline-tools" "$HOME/Downloads"
if [ ! -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]; then
  curl -fL --retry 3 'https://dl.google.com/android/repository/commandlinetools-linux-15859902_latest.zip' -o "$DOWNLOAD"
  echo '4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583  '"$DOWNLOAD" | sha256sum -c -
  unzip -q "$DOWNLOAD" -d "$SDK/cmdline-tools"
  mv "$SDK/cmdline-tools/cmdline-tools" "$SDK/cmdline-tools/latest"
fi
export ANDROID_HOME="$SDK" JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" --licenses >/dev/null || [ "${PIPESTATUS[1]}" -eq 0 ]
"$SDK/cmdline-tools/latest/bin/sdkmanager" --install 'platforms;android-35' 'build-tools;35.0.0' 'platform-tools'
printf 'Android SDK installed at %s\n' "$SDK"
