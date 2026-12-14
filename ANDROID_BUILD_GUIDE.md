# Android Build Guide (Capacitor — Separate Customer & Delivery Apps)

Two separate Android configurations are included in the repository so Customers and Delivery Boys install cleanly isolated apps backed by the same production Next.js + Supabase APIs:

1. **Customer App (`capacitor.customer.config.ts`)** — `com.vanimilkcenter.customer`
2. **Delivery Partner App (`capacitor.delivery.config.ts`)** — `com.vanimilkcenter.delivery` (opens `/delivery` directly)
3. **Admin Panel App (`capacitor.admin.config.ts`)** — `com.vanimilkcenter.admin` (opens `/admin` directly)

## Prerequisites (Not installed in the headless build environment)
- Node.js 20+
- JDK 17+ (`java -version`)
- Android Studio (Android SDK API 34+, Gradle, Build-Tools)

## 1. Initialize & Sync Android Projects
Run on a workstation with Java + Android Studio installed (Capacitor 9 reads `capacitor.config.ts` from the project root):

```bash
# Customer Android project -> ./android-customer
cp capacitor.customer.config.ts capacitor.config.ts
npx cap add android
npx cap sync android

# Delivery Android project -> ./android-delivery
cp capacitor.delivery.config.ts capacitor.config.ts
npx cap add android
npx cap sync android
```

## 2. Required AndroidManifest.xml Permissions
Add inside `android-delivery/app/src/main/AndroidManifest.xml` (and location/notification only as needed for customer):

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
```

## 3. Build Debug APK, Signed Release APK, and Play Store AAB

```bash
# Debug APK (testing)
cd android-customer && ./gradlew assembleDebug
# Output: android-customer/app/build/outputs/apk/debug/app-debug.apk

cd ../android-delivery && ./gradlew assembleDebug
# Output: android-delivery/app/build/outputs/apk/debug/app-debug.apk

# Signed Release APK & AAB (after setting signingConfigs in app/build.gradle)
./gradlew assembleRelease
./gradlew bundleRelease
```

## Important Security & Environment Note
- Neither APK/AAB embeds `SUPABASE_SECRET_KEY` or `GOOGLE_MAPS_API_KEY`.
- Push notifications require downloading your Firebase `google-services.json` into `android-customer/app/` and `android-delivery/app/`.
- **Build Status on Current Machine**: Local Java / Android SDK is not installed here, so `.apk` / `.aab` artifacts have NOT been compiled on this machine.
