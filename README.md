# REMİNDER

Android-focused time-zone-aware reminder PWA designed for GitHub Pages.

## Repository Structure
- `index.html` — Native date/time inputs, `<select>` dropdowns, description field, Google Calendar-style repeat end controls, file picker.
- `styles.css` — Mobile-first dark UI for Android viewports.
- `app.js` — DST-aware wall-clock time zone conversion (`Intl.DateTimeFormat`), repeat occurrence calculator, IndexedDB audio caching, Web Audio fallback.
- `sw.js` — Offline caching & notification click handling.
- `manifest.json` — PWA install metadata.

## Android & GitHub Pages Notes
- Push to GitHub and enable **Settings → Pages** from your default branch.
- Open in Chrome on Android and tap **Install app** / **Add to Home screen**.
- **Lock-screen limitation:** Web browsers cannot reliably wake Android from Doze/sleep or bypass silent mode when closed. For true lock-screen hardware alarms, wrap with **Capacitor** or **Trusted Web Activity (TWA)** and schedule native alarms.
