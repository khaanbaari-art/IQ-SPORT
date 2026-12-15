# IQ SPORT

Android sports platform for Islam Qala.

## Launcher icon resources

Android launcher icon resources are prepared under `android/app/src/main/res/`:

- `mipmap-anydpi-v26/ic_launcher.xml` — adaptive icon for Android 8.0 and newer.
- `mipmap-anydpi/ic_launcher.xml` — vector fallback for older Android versions.
- `drawable/ic_launcher_foreground.xml` — shared IQ + football foreground artwork.
- `values/ic_launcher_background.xml` — dark green adaptive-icon background.

When the Android application scaffold is added, set the application manifest to `android:icon="@mipmap/ic_launcher"` (and optionally `android:roundIcon="@mipmap/ic_launcher"`).
