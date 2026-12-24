# REMİNDER (v8)

Fixed cross-platform compatibility across **Linux PC**, **Windows 11 PC**, and **Android** browsers/WebView.

## Fixes in v8
- Removed the leftover orphan `Time (Android Dropdown + Native Picker)` markup block from `index.html` that broke layout/form structure.
- Removed the top-level `await initBackgroundControls()` syntax error inside `updateTzConversionPreview()` in `app.js` (which prevented the entire script from executing on Linux, Windows 11, and Android).
- Added pointer drag/scrubbing on the Material 3 24-hour clock face (`pointerdown`, `pointermove`, `pointerup`).
- Bumped service worker cache to `reminder-ist-ber-v8`.
