# REMİNDER (v4)

Android-focused **İstanbul & Berlin** time-zone-aware reminder web app + native Android `AlarmManager` bridge.

## What's Fixed in v4
- **Android Date & Time Picker Reliability:** Added guaranteed `<select>` dropdowns for Month / Day / Year and Hour / Minute / Period **paired directly** with native `<input type="date">` and `<input type="time">` controls (so even Android WebViews/browsers that block `showPicker()` or hide calendar popups always work).
