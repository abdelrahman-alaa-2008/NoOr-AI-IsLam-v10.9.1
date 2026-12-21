#!/usr/bin/env bash
set -euo pipefail

VERSION_NAME="10.9.3"
VERSION_CODE="100903"

PL="ios/App/App/Info.plist"
PBX="ios/App/App.xcodeproj/project.pbxproj"

pb() {
  if [ -f "$PL" ] && [ -x /usr/libexec/PlistBuddy ]; then
    /usr/libexec/PlistBuddy -c "$1" "$PL" >/dev/null 2>&1 || true
  fi
}

sed_inplace() {
  local expr="$1" file="$2"
  if sed --version >/dev/null 2>&1; then
    sed -i "$expr" "$file"
  else
    sed -i '' "$expr" "$file"
  fi
}

pb "Add :NSMicrophoneUsageDescription string للبحث الصوتي والتسجيل"
pb "Add :NSCameraUsageDescription string للكاميرا"
pb "Add :NSLocationWhenInUseUsageDescription string لحساب مواقيت الصلاة واتجاه القبلة"
pb "Add :NSLocationAlwaysAndWhenInUseUsageDescription string لحساب مواقيت الصلاة واتجاه القبلة"
pb "Add :NSMotionUsageDescription string للبوصلة والقبلة"

pb "Set :MinimumOSVersion 15.0"
pb "Add :MinimumOSVersion string 15.0"

pb "Add :UIBackgroundModes array"
pb "Add :UIBackgroundModes:0 string audio"

pb "Set :CFBundleIconName AppIcon"
pb "Add :CFBundleIconName string AppIcon"

if [ -f "$PBX" ]; then
  sed_inplace 's/IPHONEOS_DEPLOYMENT_TARGET = [0-9.]*;/IPHONEOS_DEPLOYMENT_TARGET = 15.0;/g' "$PBX"
  sed_inplace "s/MARKETING_VERSION = [^;]*;/MARKETING_VERSION = ${VERSION_NAME};/g" "$PBX"
  sed_inplace "s/CURRENT_PROJECT_VERSION = [^;]*;/CURRENT_PROJECT_VERSION = ${VERSION_CODE};/g" "$PBX"
  sed_inplace 's/ASSETCATALOG_COMPILER_APPICON_NAME = [^;]*;/ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;/g' "$PBX"
fi

if [ -f "ios/App/Podfile" ]; then
  sed_inplace "s/platform :ios, '[0-9.]*'/platform :ios, '15.0'/g" "ios/App/Podfile"
fi

pb "Set :CFBundleShortVersionString ${VERSION_NAME}"
pb "Add :CFBundleShortVersionString string ${VERSION_NAME}"
pb "Set :CFBundleVersion ${VERSION_CODE}"
pb "Add :CFBundleVersion string ${VERSION_CODE}"

echo "ios version -> ${VERSION_NAME} (${VERSION_CODE})"
echo "ios patched"

if [ -f "native/sounds/salamat.wav" ]; then
  cp "native/sounds/salamat.wav" "ios/App/App/salamat.wav"
fi

if compgen -G "native/sounds/adhan/*.wav" > /dev/null; then
  cp native/sounds/adhan/*.wav ios/App/App/
fi

if compgen -G "ios/App/App/*.wav" > /dev/null; then
  if ruby -e 'require "xcodeproj"' 2>/dev/null; then
    ruby -e '
require "xcodeproj"
proj = Xcodeproj::Project.open("ios/App/App.xcodeproj")
target = proj.targets.find { |t| t.name == "App" }
group = proj.main_group.find_subpath("App", true)
Dir["ios/App/App/*.wav"].sort.each do |f|
  name = File.basename(f)
  next if group.files.any? { |x| x.path == name }
  ref = group.new_reference(name)
  target.resources_build_phase.add_file_reference(ref, true)
end
proj.save
puts "sounds added to Xcode project"
'
  else
    echo "xcodeproj gem not installed; wav files copied to ios/App/App"
  fi
fi

echo "ios sounds installed"
