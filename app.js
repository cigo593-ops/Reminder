
let m3SelectedYear = 2026;
let m3SelectedMonth = 12; // 1-12
let m3SelectedDay = 24;
let m3ViewYear = 2026;
let m3ViewMonth = 12;
let m3Hour24 = 10;
let m3Minute = 45;
let m3ClockMode = 'hour'; // 'hour' | 'minute'

function formatOffsetForZone(epochMs, timeZone) {
  const offsetMin = getOffsetMinutes(new Date(epochMs), timeZone);
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(offsetMin));
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

function updateIsoOutput() {
  const dateStr = document.getElementById('startDate').value;
  const timeStr = document.getElementById('startTime').value;
  const tz = document.getElementById('targetTz')?.value || 'Europe/Istanbul';
  if (!dateStr || !timeStr) return;
  const epoch = wallClockToEpochMs(dateStr, timeStr, tz);
  const offset = formatOffsetForZone(epoch, tz);
  const parts = dateStr.split('-');
  const dmyDate = parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : dateStr;
  const iso = `${dmyDate}T${timeStr}:00${offset}`;
  const isoInput = document.getElementById('isoDateTime');
  if (isoInput) isoInput.value = `${dateStr}T${timeStr}:00${offset}`;
  const display = document.getElementById('isoOutputDisplay');
  if (display) display.textContent = iso;
}

function renderM3Calendar() {
  const monthLabel = document.getElementById('m3MonthLabel');
  const headline = document.getElementById('m3DateHeadline');
  const grid = document.getElementById('m3DaysGrid');
  if (!monthLabel || !headline || !grid) return;

  const viewDate = new Date(Date.UTC(m3ViewYear, m3ViewMonth - 1, 1));
  monthLabel.textContent = viewDate.toLocaleString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });

  const selDate = new Date(Date.UTC(m3SelectedYear, m3SelectedMonth - 1, m3SelectedDay));
  headline.textContent = selDate.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

  const firstWeekday = viewDate.getUTCDay();
  const daysInMonth = new Date(Date.UTC(m3ViewYear, m3ViewMonth, 0)).getUTCDate();

  grid.innerHTML = '';
  for (let i = 0; i < firstWeekday; i++) {
    grid.appendChild(document.createElement('span'));
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'm3-day-btn' + (
      d === m3SelectedDay && m3ViewMonth === m3SelectedMonth && m3ViewYear === m3SelectedYear ? ' selected' : ''
    );
    btn.textContent = String(d);
    btn.addEventListener('click', () => {
      m3SelectedYear = m3ViewYear;
      m3SelectedMonth = m3ViewMonth;
      m3SelectedDay = d;
      renderM3Calendar();
    });
    grid.appendChild(btn);
  }
}

function renderM3ClockFace() {
  const face = document.getElementById('m3ClockFace');
  const hand = document.getElementById('m3ClockHand');
  if (!face || !hand) return;

  face.querySelectorAll('.m3-clock-num').forEach(n => n.remove());

  const cx = 110;
  const cy = 110;

  if (m3ClockMode === 'hour') {
    const outerHours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const innerHours = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

    outerHours.forEach((h, idx) => {
      const angle = (idx * 30 - 90) * (Math.PI / 180);
      const r = 86;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm3-clock-num' + (m3Hour24 === h ? ' active' : '');
      btn.textContent = String(h).padStart(2, '0');
      btn.style.left = `${cx + r * Math.cos(angle)}px`;
      btn.style.top = `${cy + r * Math.sin(angle)}px`;
      btn.addEventListener('click', () => {
        m3Hour24 = h;
        syncM3TimeInputs();
      });
      face.appendChild(btn);
    });

    innerHours.forEach((h, idx) => {
      const angle = (idx * 30 - 90) * (Math.PI / 180);
      const r = 54;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm3-clock-num' + (m3Hour24 === h ? ' active' : '');
      btn.textContent = String(h).padStart(2, '0');
      btn.style.left = `${cx + r * Math.cos(angle)}px`;
      btn.style.top = `${cy + r * Math.sin(angle)}px`;
      btn.addEventListener('click', () => {
        m3Hour24 = h;
        syncM3TimeInputs();
      });
      face.appendChild(btn);
    });

    const isInner = m3Hour24 === 0 || m3Hour24 >= 13;
    const deg = (m3Hour24 % 12) * 30;
    hand.style.height = isInner ? '54px' : '86px';
    hand.style.marginTop = isInner ? '-54px' : '-86px';
    hand.style.transform = `rotate(${deg}deg)`;
  } else {
    for (let m = 0; m < 60; m += 5) {
      const angle = (m * 6 - 90) * (Math.PI / 180);
      const r = 86;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm3-clock-num' + (m3Minute === m ? ' active' : '');
      btn.textContent = String(m).padStart(2, '0');
      btn.style.left = `${cx + r * Math.cos(angle)}px`;
      btn.style.top = `${cy + r * Math.sin(angle)}px`;
      btn.addEventListener('click', () => {
        m3Minute = m;
        syncM3TimeInputs();
      });
      face.appendChild(btn);
    }
    const deg = m3Minute * 6;
    hand.style.height = '86px';
    hand.style.marginTop = '-86px';
    hand.style.transform = `rotate(${deg}deg)`;
  }

  document.getElementById('m3ModeHourBtn').classList.toggle('active', m3ClockMode === 'hour');
  document.getElementById('m3ModeMinBtn').classList.toggle('active', m3ClockMode === 'minute');
}

function syncM3TimeInputs() {
  document.getElementById('m3HourInput').value = String(m3Hour24).padStart(2, '0');
  document.getElementById('m3MinuteInput').value = String(m3Minute).padStart(2, '0');
  renderM3ClockFace();
}

function initMaterial3Pickers(defaultDateObj) {
  m3SelectedYear = defaultDateObj.getFullYear();
  m3SelectedMonth = defaultDateObj.getMonth() + 1;
  m3SelectedDay = defaultDateObj.getDate();
  m3ViewYear = m3SelectedYear;
  m3ViewMonth = m3SelectedMonth;
  m3Hour24 = defaultDateObj.getHours();
  m3Minute = defaultDateObj.getMinutes();

  document.getElementById('openM3PickerBtn').addEventListener('click', () => {
    const curDate = document.getElementById('startDate').value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(curDate)) {
      const [y, m, d] = curDate.split('-').map(Number);
      m3SelectedYear = y; m3SelectedMonth = m; m3SelectedDay = d;
      m3ViewYear = y; m3ViewMonth = m;
    }
    const curTime = document.getElementById('startTime').value;
    if (/^\d{2}:\d{2}$/.test(curTime)) {
      const [hh, mm] = curTime.split(':').map(Number);
      m3Hour24 = hh; m3Minute = mm;
    }
    renderM3Calendar();
    document.getElementById('m3DateDialog').classList.add('active');
  });

  document.getElementById('m3PrevMonthBtn').addEventListener('click', () => {
    m3ViewMonth -= 1;
    if (m3ViewMonth < 1) { m3ViewMonth = 12; m3ViewYear -= 1; }
    renderM3Calendar();
  });

  document.getElementById('m3NextMonthBtn').addEventListener('click', () => {
    m3ViewMonth += 1;
    if (m3ViewMonth > 12) { m3ViewMonth = 1; m3ViewYear += 1; }
    renderM3Calendar();
  });

  document.getElementById('m3DateCancelBtn').addEventListener('click', () => {
    document.getElementById('m3DateDialog').classList.remove('active');
  });

  document.getElementById('m3DateNextBtn').addEventListener('click', () => {
    document.getElementById('m3DateDialog').classList.remove('active');
    m3ClockMode = 'hour';
    syncM3TimeInputs();
    document.getElementById('m3TimeDialog').classList.add('active');
  });

  document.getElementById('m3TimeBackBtn').addEventListener('click', () => {
    document.getElementById('m3TimeDialog').classList.remove('active');
    renderM3Calendar();
    document.getElementById('m3DateDialog').classList.add('active');
  });

  document.getElementById('m3ModeHourBtn').addEventListener('click', () => {
    m3ClockMode = 'hour';
    renderM3ClockFace();
  });

  document.getElementById('m3ModeMinBtn').addEventListener('click', () => {
    m3ClockMode = 'minute';
    renderM3ClockFace();
  });

  document.getElementById('m3HourInput').addEventListener('change', (e) => {
    m3Hour24 = Math.max(0, Math.min(23, Number(e.target.value) || 0));
    syncM3TimeInputs();
  });

  document.getElementById('m3MinuteInput').addEventListener('change', (e) => {
    m3Minute = Math.max(0, Math.min(59, Number(e.target.value) || 0));
    syncM3TimeInputs();
  });

  document.getElementById('m3TimeConfirmBtn').addEventListener('click', () => {
    const h = Math.max(0, Math.min(23, Number(document.getElementById('m3HourInput').value) || 0));
    const m = Math.max(0, Math.min(59, Number(document.getElementById('m3MinuteInput').value) || 0));
    const dateStr = `${m3SelectedYear}-${String(m3SelectedMonth).padStart(2, '0')}-${String(m3SelectedDay).padStart(2, '0')}`;
    const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    document.getElementById('startDate').value = dateStr;
    document.getElementById('startTime').value = timeStr;
    document.getElementById('m3TimeDialog').classList.remove('active');
    updateIsoOutput();
    updateTzConversionPreview();
  });


  const clockFace = document.getElementById('m3ClockFace');
  let isDraggingClock = false;
  const updateFromPointer = (clientX, clientY) => {
    const rect = clockFace.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (angleDeg < 0) angleDeg += 360;
    if (m3ClockMode === 'hour') {
      const step = Math.round(angleDeg / 30) % 12;
      const isInner = dist < rect.width * 0.30;
      if (isInner) {
        m3Hour24 = step === 0 ? 0 : step + 12;
      } else {
        m3Hour24 = step === 0 ? 12 : step;
      }
    } else {
      m3Minute = Math.round(angleDeg / 6) % 60;
    }
    syncM3TimeInputs();
  };
  clockFace.addEventListener('pointerdown', (e) => {
    isDraggingClock = true;
    clockFace.setPointerCapture?.(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  });
  clockFace.addEventListener('pointermove', (e) => {
    if (!isDraggingClock) return;
    updateFromPointer(e.clientX, e.clientY);
  });
  const endDrag = () => { isDraggingClock = false; };
  clockFace.addEventListener('pointerup', endDrag);
  clockFace.addEventListener('pointercancel', endDrag);

  updateIsoOutput();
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
  const localTz = getLocalTimeZone();
  updateIsoOutput();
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

  startDateEl.value = getLocalDateInputValue(defaultTime);
  startTimeEl.value = getLocalTimeInputValue(defaultTime);
  initMaterial3Pickers(defaultTime);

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
    initMaterial3Pickers(resetTime);
    syncRepeatSelectors('freq');
    updateTzConversionPreview();
  });

  document.getElementById('dismissAlarmBtn').addEventListener('click', dismissAlarm);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Re-sync any active reminders to Android AlarmManager on startup
  loadReminders().forEach(syncNativeAndroidAlarm);

  await initBackgroundControls();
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
  if (!document.getElementById('bgColorPicker')) return;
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
