# Immufy app (Android)

Search or paste a YouTube link, keep listening with the screen locked, download
songs for offline. Needs the server in `../backend`.

## Build

```bash
npm install
npx expo prebuild -p android
cd android
JAVA_HOME=$HOME/.local/share/mise/installs/java/17 ANDROID_HOME=$HOME/Android/Sdk \
  ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

APK: `android/app/build/outputs/apk/release/app-release.apk`

`EXPO_PUBLIC_SERVER_URL` in `.env.local` prefills the server address. It can be
changed in the app's Settings. Keep the same signing key between builds, or each
phone gets a new ID and an empty library.
