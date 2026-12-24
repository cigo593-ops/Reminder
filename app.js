
function populateDateDropdowns(baseYear) {
  const monthEl = document.getElementById('dateMonth');
  const dayEl = document.getElementById('dateDay');
  const yearEl = document.getElementById('dateYear');

  monthEl.innerHTML = '';
  for (let m = 1; m <= 12; m++) {
    const opt = document.createElement('option');
    opt.value = String(m).padStart(2, '0');
    opt.textContent = new Date(2026, m - 1, 1).toLocaleString(undefined, { month: 'short' });
    monthEl.appendChild(opt);
  }

  yearEl.innerHTML = '';
  for (let y = baseYear - 1; y <= baseYear + 25; y++) {
    const opt = document.createElement('option');
    opt.value = String(y);
    opt.textContent = String(y);
    yearEl.appendChild(opt);
  }

  rebuildDaysForSelectedMonthYear();
}

function rebuildDaysForSelectedMonthYear() {
  const monthEl = document.getElementById('dateMonth');
  const dayEl = document.getElementById('dateDay');
  const yearEl = document.getElementById('dateYear');
  const y = Number(yearEl.value) || 2026;
  const m = Number(monthEl.value) || 1;
  const prevDay = Number(dayEl.value) || 1;
  const maxDay = new Date(Date.UTC(y, m, 0)).getUTCDate();

  dayEl.innerHTML = '';
  for (let d = 1; d <= maxDay; d++) {
    const opt = document.createElement('option');
    opt.value = String(d).padStart(2, '0');
    opt.textContent = String(d).padStart(2, '0');
    dayEl.appendChild(opt);
  }
  dayEl.value = String(Math.min(prevDay, maxDay)).padStart(2, '0');
}

function populateTimeDropdowns() {
  const hourEl = document.getElementById('timeHour');
  const minEl = document.getElementById('timeMinute');
  hourEl.innerHTML = '';
  for (let h = 0; h < 24; h++) {
    const opt = document.createElement('option');
    opt.value = String(h).padStart(2, '0');
    opt.textContent = String(h).padStart(2, '0');
    hourEl.appendChild(opt);
  }
  minEl.innerHTML = '';
  for (let m = 0; m < 60; m++) {
    const opt = document.createElement('option');
    opt.value = String(m).padStart(2, '0');
    opt.textContent = String(m).padStart(2, '0');
    minEl.appendChild(opt);
  }
}

function syncDropdownsFromInputs() {
  const dateVal = document.getElementById('startDate').value;
  const timeVal = document.getElementById('startTime').value;
  if (dateVal && /^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
    const [y, m, d] = dateVal.split('-');
    const yearEl = document.getElementById('dateYear');
    if (!Array.from(yearEl.options).some(o => o.value === y)) {
      const opt = document.createElement('option');
      opt.value = y;
      opt.textContent = y;
      yearEl.appendChild(opt);
    }
    yearEl.value = y;
    document.getElementById('dateMonth').value = m;
    rebuildDaysForSelectedMonthYear();
    document.getElementById('dateDay').value = d;
  }
  if (timeVal && /^\d{2}:\d{2}$/.test(timeVal)) {
    const [hh, mm] = timeVal.split(':');
    document.getElementById('timePeriod').value = '24h';
    document.getElementById('timeHour').value = hh;
    document.getElementById('timeMinute').value = mm;
  }
}

function syncInputsFromDropdowns() {
  rebuildDaysForSelectedMonthYear();
  const y = document.getElementById('dateYear').value;
  const m = document.getElementById('dateMonth').value;
  const d = document.getElementById('dateDay').value;
  document.getElementById('startDate').value = `${y}-${m}-${d}`;

  let h = Number(document.getElementById('timeHour').value) || 0;
  const mm = document.getElementById('timeMinute').value || '00';
  const period = document.getElementById('timePeriod').value;
  if (period === 'AM') {
    h = h % 12;
  } else if (period === 'PM') {
    h = (h % 12) + 12;
  }
  document.getElementById('startTime').value = `${String(h).padStart(2, '0')}:${mm}`;
  updateTzConversionPreview();
}

const DB_NAME = 'reminder_tz_db';
const DB_VERSION = 1;
const AUDIO_STORE = 'audio_files';
const STORAGE_KEY = 'reminder_tz_items_v3';

const ALLOWED_TIMEZONES = [
  { id: 'Europe/Istanbul', label: 'İstanbul (Europe/Istanbul)' },
  { id: 'Europe/Berlin', label: 'Berlin (Europe/Berlin)' }
];

const UNIT_LABELS = {
  none: 'One-time',
  daily: 'Day(s)',
  weekly: 'Week(s)',
  monthly: 'Month(s)',
  yearly: 'Year(s)'
};

let dbPromise = null;
let sessionAudioUrl = null;
let activeAlarmReminder = null;
let alarmAudioEl = null;
let beepInterval = null;

function isNativeAndroidBridgeAvailable() {
  return typeof window.AndroidAlarmBridge === 'object' && window.AndroidAlarmBridge !== null;
}

function openAudioDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function saveAudioToIdb(id, file) {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).put({
      id,
      name: file.name,
      type: file.type,
      blob: file
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getAudioFromIdb(id) {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const req = tx.objectStore(AUDIO_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function getLocalTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul';
}

function getLocalDateInputValue(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalTimeInputValue(dateObj) {
  const hh = String(dateObj.getHours()).padStart(2, '0');
  const mm = String(dateObj.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getOffsetMinutes(date, timeZone) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = Object.fromEntries(
    dtf.formatToParts(date).filter(p => p.type !== 'literal').map(p => [p.type, p.value])
  );
  const hour = parts.hour === '24' ? '00' : parts.hour;
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(hour),
    Number(parts.minute),
    Number(parts.second)
  );
  return (asUtc - date.getTime()) / 60000;
}

function wallClockToEpochMs(dateStr, timeStr, timeZone) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  let utcGuess = Date.UTC(y, m - 1, d, hh, mm, 0);
  for (let i = 0; i < 3; i++) {
    const offsetMin = getOffsetMinutes(new Date(utcGuess), timeZone);
    utcGuess = Date.UTC(y, m - 1, d, hh, mm, 0) - offsetMin * 60000;
  }
  return utcGuess;
}

function formatInZone(epochMs, timeZone) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  }).format(new Date(epochMs));
}

function loadReminders() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveReminders(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function updateTzConversionPreview() {
  const dateVal = document.getElementById('startDate').value;
  const timeVal = document.getElementById('startTime').value;
  const targetTz = document.getElementById('targetTz').value;
  await initBackgroundControls();
  const localTz = getLocalTimeZone();
  const el = document.getElementById('tzPreview');

  if (!dateVal || !timeVal) {
    el.textContent = 'Select a date and time to compare İstanbul and Berlin.';
    return;
  }
  const targetEpoch = wallClockToEpochMs(dateVal, timeVal, targetTz);
  const istFormatted = formatInZone(targetEpoch, 'Europe/Istanbul');
  const berFormatted = formatInZone(targetEpoch, 'Europe/Berlin');
  const localFormatted = formatInZone(targetEpoch, localTz);

  el.innerHTML =
    `<strong>İstanbul:</strong> ${istFormatted}<br>` +
    `<strong>Berlin:</strong> ${berFormatted}<br>` +
    `<strong>Your Browser (${localTz}):</strong> ${localFormatted}`;
}

function syncRepeatSelectors(source) {
  const freqEl = document.getElementById('repeatFreq');
  const unitEl = document.getElementById('repeatUnit');
  const intervalField = document.getElementById('repeatIntervalField');
  const endSection = document.getElementById('repeatEndSection');

  if (source === 'unit') {
    freqEl.value = unitEl.value;
  } else {
    unitEl.value = freqEl.value;
  }

  const freq = freqEl.value;
  const isRepeating = freq !== 'none';
  intervalField.style.display = isRepeating ? 'block' : 'none';
  endSection.style.display = isRepeating ? 'block' : 'none';

  const endType = document.querySelector('input[name="endType"]:checked')?.value || 'never';
  document.getElementById('endDateField').style.display = endType === 'on_date' ? 'block' : 'none';
  document.getElementById('endCountField').style.display = endType === 'after_n' ? 'block' : 'none';
}

function advanceWallClock(dateStr, freq, interval) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (freq === 'daily') {
    dt.setUTCDate(dt.getUTCDate() + interval);
  } else if (freq === 'weekly') {
    dt.setUTCDate(dt.getUTCDate() + 7 * interval);
  } else if (freq === 'monthly') {
    dt.setUTCMonth(dt.getUTCMonth() + interval);
  } else if (freq === 'yearly') {
    const targetYear = y + interval;
    const maxDay = new Date(Date.UTC(targetYear, m, 0)).getUTCDate();
    return `${targetYear}-${String(m).padStart(2, '0')}-${String(Math.min(d, maxDay)).padStart(2, '0')}`;
  }
  return dt.toISOString().slice(0, 10);
}

function computeNextOccurrence(reminder) {
  if (reminder.completed) return null;
  if (reminder.repeatFreq === 'none') {
    const epoch = wallClockToEpochMs(reminder.startDate, reminder.startTime, reminder.targetTz);
    return epoch >= Date.now() - 60000 ? epoch : null;
  }

  let currentDate = reminder.startDate;
  const interval = Math.max(1, Number(reminder.repeatInterval) || 1);
  let occurrencesShown = reminder.firedCount || 0;
  const maxGuards = 500;

  for (let i = 0; i < maxGuards; i++) {
    if (reminder.endType === 'after_n' && occurrencesShown >= Number(reminder.endCount || 1)) {
      return null;
    }
    if (reminder.endType === 'on_date' && reminder.endDate && currentDate > reminder.endDate) {
      return null;
    }
    const epoch = wallClockToEpochMs(currentDate, reminder.startTime, reminder.targetTz);
    if (epoch >= Date.now() - 30000 && !reminder.firedEpochs?.includes(epoch)) {
      return epoch;
    }
    currentDate = advanceWallClock(currentDate, reminder.repeatFreq, interval);
  }
  return null;
}

// Schedules exact wake-up alarm in Android native wrapper (bypasses Doze & silent mode)
function syncNativeAndroidAlarm(reminder) {
  if (!isNativeAndroidBridgeAvailable()) return;
  const nextEpoch = computeNextOccurrence(reminder);
  if (nextEpoch) {
    try {
      window.AndroidAlarmBridge.scheduleExactAlarm(
        String(reminder.id),
        Number(nextEpoch),
        String(reminder.title || 'REMİNDER'),
        String(reminder.description || ''),
        String(reminder.audioName || '')
      );
    } catch {}
  } else {
    try {
      window.AndroidAlarmBridge.cancelAlarm(String(reminder.id));
    } catch {}
  }
}

function startFallbackBeep() {
  stopAlarmSound();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const playTone = () => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.12;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  };
  playTone();
  beepInterval = setInterval(playTone, 1200);
}

async function playAlarmSound(reminder) {
  stopAlarmSound();
  if (sessionAudioUrl) {
    alarmAudioEl = new Audio(sessionAudioUrl);
    alarmAudioEl.loop = true;
    try {
      await alarmAudioEl.play();
      return;
    } catch {}
  }
  const stored = await getAudioFromIdb(reminder.audioId || 'default_alarm');
  if (stored && stored.blob) {
    const url = URL.createObjectURL(stored.blob);
    alarmAudioEl = new Audio(url);
    alarmAudioEl.loop = true;
    try {
      await alarmAudioEl.play();
      return;
    } catch {}
  }
  startFallbackBeep();
}

function stopAlarmSound() {
  if (alarmAudioEl) {
    alarmAudioEl.pause();
    alarmAudioEl.currentTime = 0;
    alarmAudioEl = null;
  }
  if (beepInterval) {
    clearInterval(beepInterval);
    beepInterval = null;
  }
}

async function triggerAlarm(reminder, epochMs) {
  activeAlarmReminder = { reminder, epochMs };
  document.getElementById('alarmTitle').textContent = reminder.title || 'REMİNDER';
  document.getElementById('alarmDesc').textContent = reminder.description || 'No description provided.';
  document.getElementById('alarmTime').textContent =
    `İstanbul: ${formatInZone(epochMs, 'Europe/Istanbul')} | Berlin: ${formatInZone(epochMs, 'Europe/Berlin')}`;
  document.getElementById('alarmModal').classList.add('active');

  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(reminder.title || 'REMİNDER', {
        body: reminder.description || formatInZone(epochMs, reminder.targetTz),
        requireInteraction: true
      });
    } catch {}
  }

  await playAlarmSound(reminder);
}

function dismissAlarm() {
  stopAlarmSound();
  document.getElementById('alarmModal').classList.remove('active');
  if (!activeAlarmReminder) return;

  const { reminder, epochMs } = activeAlarmReminder;
  const list = loadReminders();
  const idx = list.findIndex(r => r.id === reminder.id);
  if (idx !== -1) {
    const item = list[idx];
    item.firedCount = (item.firedCount || 0) + 1;
    item.firedEpochs = Array.from(new Set([...(item.firedEpochs || []), epochMs]));
    if (item.repeatFreq === 'none') {
      item.completed = true;
    } else if (item.endType === 'after_n' && item.firedCount >= Number(item.endCount || 1)) {
      item.completed = true;
    }
    saveReminders(list);
    syncNativeAndroidAlarm(item);
  }
  activeAlarmReminder = null;
  renderReminders();
}

function renderReminders() {
  const container = document.getElementById('reminderList');
  const list = loadReminders();
  if (!list.length) {
    container.innerHTML = '<p class="notice">No reminders saved yet.</p>';
    return;
  }

  container.innerHTML = list.map(r => {
    const nextEpoch = computeNextOccurrence(r);
    const nextText = nextEpoch
      ? `İstanbul: ${formatInZone(nextEpoch, 'Europe/Istanbul')} · Berlin: ${formatInZone(nextEpoch, 'Europe/Berlin')}`
      : 'Finished / Completed';
    const unitLabel = UNIT_LABELS[r.repeatFreq] || r.repeatFreq;
    const repeatLabel = r.repeatFreq === 'none'
      ? 'One-time'
      : `Every ${r.repeatInterval || 1} ${unitLabel} — Ends: ${
          r.endType === 'never' ? 'Never'
          : r.endType === 'on_date' ? `On ${r.endDate}`
          : `After ${r.endCount} occurrences`
        }`;

    return `
      <div class="reminder-item">
        <div class="reminder-top">
          <div>
            <div class="reminder-title">${escapeHtml(r.title)}</div>
            <div class="reminder-meta">${escapeHtml(r.description || '')}</div>
            <div class="reminder-meta">Anchor: ${escapeHtml(r.targetTz)} · Next: ${escapeHtml(nextText)}</div>
            <div class="reminder-meta">${escapeHtml(repeatLabel)} · Audio: ${escapeHtml(r.audioName || 'Fallback tone')}</div>
          </div>
          <button type="button" class="danger" onclick="deleteReminder('${r.id}')">Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

function deleteReminder(id) {
  if (isNativeAndroidBridgeAvailable()) {
    try { window.AndroidAlarmBridge.cancelAlarm(String(id)); } catch {}
  }
  const next = loadReminders().filter(r => r.id !== id);
  saveReminders(next);
  renderReminders();
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function checkDueReminders() {
  if (activeAlarmReminder) return;
  const now = Date.now();
  const list = loadReminders();
  for (const r of list) {
    const nextEpoch = computeNextOccurrence(r);
    if (nextEpoch !== null && now >= nextEpoch && now - nextEpoch < 60000) {
      triggerAlarm(r, nextEpoch);
      break;
    }
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const localTz = getLocalTimeZone();
  document.getElementById('localTzBadge').textContent = `Local: ${localTz}`;

  const runtimeModeEl = document.getElementById('runtimeModeStatus');
  if (isNativeAndroidBridgeAvailable()) {
    runtimeModeEl.textContent = 'Native Android AlarmManager Bridge Connected (Doze & Silent-Mode Bypass Active)';
  } else {
    runtimeModeEl.textContent = 'Browser / PWA Mode (Install the included Android TWA/WebView wrapper in /android-native to bypass Doze & silent mode when closed)';
  }

  const tzSelect = document.getElementById('targetTz');
  ALLOWED_TIMEZONES.forEach(tz => {
    const opt = document.createElement('option');
    opt.value = tz.id;
    opt.textContent = tz.label;
    if (tz.id === localTz) opt.selected = true;
    tzSelect.appendChild(opt);
  });

  const defaultTime = new Date(Date.now() + 5 * 60000);
  const startDateEl = document.getElementById('startDate');
  const startTimeEl = document.getElementById('startTime');
  const endDateEl = document.getElementById('endDate');

  populateDateDropdowns(defaultTime.getFullYear());
  populateTimeDropdowns();
  startDateEl.value = getLocalDateInputValue(defaultTime);
  startTimeEl.value = getLocalTimeInputValue(defaultTime);
  syncDropdownsFromInputs();

  ['dateMonth', 'dateDay', 'dateYear', 'timeHour', 'timeMinute', 'timePeriod'].forEach(id => {
    document.getElementById(id).addEventListener('change', syncInputsFromDropdowns);
  });
  startDateEl.addEventListener('change', syncDropdownsFromInputs);
  startTimeEl.addEventListener('change', syncDropdownsFromInputs);

  [startDateEl, startTimeEl, endDateEl].forEach(el => {
    el.addEventListener('click', () => {
      if (typeof el.showPicker === 'function') {
        try { el.showPicker(); } catch {}
      }
    });
  });

  ['startDate', 'startTime', 'targetTz'].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener('input', updateTzConversionPreview);
    el.addEventListener('change', updateTzConversionPreview);
  });
  updateTzConversionPreview();

  document.getElementById('repeatFreq').addEventListener('change', () => syncRepeatSelectors('freq'));
  document.getElementById('repeatUnit').addEventListener('change', () => syncRepeatSelectors('unit'));
  document.querySelectorAll('input[name="endType"]').forEach(el => {
    el.addEventListener('change', () => syncRepeatSelectors('end'));
  });
  syncRepeatSelectors('freq');

  const storedAudio = await getAudioFromIdb('default_alarm');
  if (storedAudio) {
    document.getElementById('audioStatus').textContent = `Saved in IndexedDB: ${storedAudio.name}`;
  }

  document.getElementById('audioPicker').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (sessionAudioUrl) URL.revokeObjectURL(sessionAudioUrl);
    sessionAudioUrl = URL.createObjectURL(file);
    try {
      await saveAudioToIdb('default_alarm', file);
      document.getElementById('audioStatus').textContent = `Selected & cached in IndexedDB: ${file.name}`;
    } catch {
      document.getElementById('audioStatus').textContent = `Selected for this session (storage fallback): ${file.name}`;
    }
    if (isNativeAndroidBridgeAvailable()) {
      try {
        const b64 = await blobToBase64(file);
        window.AndroidAlarmBridge.saveCustomAudioBase64(file.name, b64);
      } catch {}
    }
  });

  document.getElementById('previewAudioBtn').addEventListener('click', async () => {
    await playAlarmSound({ audioId: 'default_alarm' });
    setTimeout(() => stopAlarmSound(), 2500);
  });

  document.getElementById('requestNotifBtn').addEventListener('click', async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    document.getElementById('notifStatus').textContent = `Permission: ${perm}`;
  });

  document.getElementById('reminderForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const repeatFreq = document.getElementById('repeatFreq').value;
    const endType = document.querySelector('input[name="endType"]:checked')?.value || 'never';
    const audioStatusText = document.getElementById('audioStatus').textContent;
    const audioName = document.getElementById('audioPicker').files?.[0]?.name
      || (audioStatusText.includes(':') ? audioStatusText.split(':').slice(1).join(':').trim() : 'Fallback tone');

    const reminder = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      title: document.getElementById('title').value.trim() || 'REMİNDER',
      description: document.getElementById('description').value.trim(),
      startDate: startDateEl.value,
      startTime: startTimeEl.value,
      targetTz: tzSelect.value,
      repeatFreq,
      repeatInterval: Math.max(1, Number(document.getElementById('repeatInterval').value) || 1),
      endType,
      endDate: endDateEl.value,
      endCount: Math.max(1, Number(document.getElementById('endCount').value) || 1),
      audioId: 'default_alarm',
      audioName,
      firedCount: 0,
      firedEpochs: [],
      completed: false
    };

    const list = loadReminders();
    list.unshift(reminder);
    saveReminders(list);
    syncNativeAndroidAlarm(reminder);
    renderReminders();

    const resetTime = new Date(Date.now() + 5 * 60000);
    e.target.reset();
    tzSelect.value = ALLOWED_TIMEZONES.some(z => z.id === localTz) ? localTz : 'Europe/Istanbul';
    startDateEl.value = getLocalDateInputValue(resetTime);
    startTimeEl.value = getLocalTimeInputValue(resetTime);
    syncDropdownsFromInputs();
    syncRepeatSelectors('freq');
    updateTzConversionPreview();
  });

  document.getElementById('dismissAlarmBtn').addEventListener('click', dismissAlarm);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Re-sync any active reminders to Android AlarmManager on startup
  loadReminders().forEach(syncNativeAndroidAlarm);

  renderReminders();
  setInterval(checkDueReminders, 1000);
});


const BG_COLOR_KEY = 'reminder_bg_color_v5';
const BG_STORE = 'bg_images';
let sessionBgImageUrl = null;

function ensureBgStoreOnUpgrade() {
  // Handled below via a dedicated small IndexedDB helper for background images
}

function openBgDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('reminder_bg_db', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BG_STORE)) {
        db.createObjectStore(BG_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveBgImageToIdb(file) {
  const db = await openBgDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BG_STORE, 'readwrite');
    tx.objectStore(BG_STORE).put({ id: 'active_bg', name: file.name, blob: file });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getBgImageFromIdb() {
  try {
    const db = await openBgDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(BG_STORE, 'readonly');
      const req = tx.objectStore(BG_STORE).get('active_bg');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function clearBgImageFromIdb() {
  try {
    const db = await openBgDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(BG_STORE, 'readwrite');
      tx.objectStore(BG_STORE).delete('active_bg');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

function applyBackgroundColor(hex) {
  document.documentElement.style.setProperty('--bg', hex);
  document.body.style.backgroundColor = hex;
  const colorPicker = document.getElementById('bgColorPicker');
  if (colorPicker) colorPicker.value = hex;
}

function applyBackgroundImageUrl(url, label) {
  if (url) {
    document.body.style.backgroundImage = `url("${url}")`;
    document.body.classList.add('has-bg-image');
    const status = document.getElementById('bgStatus');
    if (status && label) status.textContent = `Background image: ${label}`;
  } else {
    document.body.style.backgroundImage = '';
    document.body.classList.remove('has-bg-image');
  }
}

async function initBackgroundControls() {
  const savedColor = localStorage.getItem(BG_COLOR_KEY) || '#0b1020';
  applyBackgroundColor(savedColor);

  const storedBg = await getBgImageFromIdb();
  if (storedBg && storedBg.blob) {
    sessionBgImageUrl = URL.createObjectURL(storedBg.blob);
    applyBackgroundImageUrl(sessionBgImageUrl, storedBg.name);
  } else {
    document.getElementById('bgStatus').textContent = `Background colour: ${savedColor}`;
  }

  document.getElementById('bgColorPicker').addEventListener('input', (e) => {
    const hex = e.target.value;
    localStorage.setItem(BG_COLOR_KEY, hex);
    applyBackgroundColor(hex);
    if (!document.body.classList.contains('has-bg-image')) {
      document.getElementById('bgStatus').textContent = `Background colour: ${hex}`;
    }
  });

  document.getElementById('resetBgColorBtn').addEventListener('click', () => {
    localStorage.removeItem(BG_COLOR_KEY);
    applyBackgroundColor('#0b1020');
    if (!document.body.classList.contains('has-bg-image')) {
      document.getElementById('bgStatus').textContent = 'Background colour: #0b1020';
    }
  });

  document.getElementById('bgImagePicker').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (sessionBgImageUrl) URL.revokeObjectURL(sessionBgImageUrl);
    sessionBgImageUrl = URL.createObjectURL(file);
    applyBackgroundImageUrl(sessionBgImageUrl, file.name);
    try {
      await saveBgImageToIdb(file);
      document.getElementById('bgStatus').textContent = `Saved background image: ${file.name}`;
    } catch {
      document.getElementById('bgStatus').textContent = `Active for session: ${file.name}`;
    }
  });

  document.getElementById('clearBgImageBtn').addEventListener('click', async () => {
    if (sessionBgImageUrl) {
      URL.revokeObjectURL(sessionBgImageUrl);
      sessionBgImageUrl = null;
    }
    document.getElementById('bgImagePicker').value = '';
    await clearBgImageFromIdb();
    applyBackgroundImageUrl(null);
    const hex = localStorage.getItem(BG_COLOR_KEY) || '#0b1020';
    document.getElementById('bgStatus').textContent = `Background colour: ${hex}`;
  });
}
