/* ======================================================================
   THE NEW ME — app logic
   Persistence: localStorage (works in any browser, no backend required)
   ====================================================================== */

const PALETTE = ['#E10600','#FF4D4D','#8B1E2F','#B33A3A','#FF7A59','#D94040','#A83232'];
const DOW = ['S','M','T','W','T','F','S'];

const LS_USER = 'newme_user';
const LS_HABITS = 'newme_habits';
const LS_SETTINGS = 'newme_settings';
const LS_LAST_QUOTE_SHOWN = 'newme_last_quote_shown_date';

let user = null;
let habits = [];
let selectedId = null;
let calMonth = new Date();
let pickedColor = PALETTE[0];
let settings = { remindersOn: false, reminderTime: '08:00', quotePopupOn: true, soundOn: true };
let reminderTimeoutId = null;
let currentQuoteIndex = 0;

/* ---------------- Daily Ignition quotes ----------------
   Original lines themed around forging, fire, and rebuilding —
   matches the black-and-red "forge" identity of the app.
--------------------------------------------------------- */
const QUOTES = [
  "Steel isn't born sharp. It's beaten into shape.",
  "The fire doesn't ask if you're ready. It just burns away what isn't you.",
  "Every day you don't quit is a hammer strike on the old version of you.",
  "Discipline is the ember you protect when the wind picks up.",
  "You don't rise to your goals. You fall to the habits you kept.",
  "The forge doesn't care how you feel today. Show up anyway.",
  "A streak isn't proof you're strong. It's proof you're becoming strong.",
  "Cravings are loud for a minute. Regret is loud for a lot longer.",
  "Nobody sees the thousand small choices. They only see who you became.",
  "The new you isn't found. It's welded, one decision at a time.",
  "You already survived every hard day before this one. That's your track record.",
  "Comfort is the quiet enemy. It never announces itself.",
  "Progress doesn't feel dramatic. It feels like doing it again tomorrow.",
  "The version of you that gives up tonight doesn't get to see who you'd have become.",
  "Heat doesn't destroy steel. It's what makes steel finally hold its shape.",
  "You're not starting over. You're adding another layer to the blade.",
  "Willpower is a muscle. You're in the gym right now, not the finish line.",
  "The urge will pass whether you feed it or not. Choose which one costs you nothing.",
  "One log, one day, one small act of proof that you meant it this time.",
  "The old you had excuses ready. The new you has receipts.",
  "It's not about never wanting it. It's about wanting who you're becoming more.",
  "Every rep in the dark builds the person who shows up in the light.",
  "You don't need motivation today. You already made the decision — just keep it.",
  "The strongest metal has been through the most fire. So are you.",
];

/* ---------------- storage helpers ---------------- */
function loadUser(){ try{ const v = localStorage.getItem(LS_USER); return v ? JSON.parse(v) : null; } catch(e){ return null; } }
function saveUser(u){ try{ localStorage.setItem(LS_USER, JSON.stringify(u)); } catch(e){ console.error(e); } }
function clearUser(){ try{ localStorage.removeItem(LS_USER); } catch(e){} }

function loadHabits(){ try{ const v = localStorage.getItem(LS_HABITS); return v ? JSON.parse(v) : null; } catch(e){ return null; } }
function saveHabits(){ try{ localStorage.setItem(LS_HABITS, JSON.stringify(habits)); } catch(e){ console.error(e); } }

function loadSettings(){
  try{
    const v = localStorage.getItem(LS_SETTINGS);
    if (v) settings = Object.assign(settings, JSON.parse(v));
  } catch(e){}
}
function saveSettings(){ try{ localStorage.setItem(LS_SETTINGS, JSON.stringify(settings)); } catch(e){ console.error(e); } }

/* ---------------- date helpers ---------------- */
function todayStr(){ return fmt(new Date()); }
function fmt(d){ const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,'0'), day=String(d.getDate()).padStart(2,'0'); return `${y}-${m}-${day}`; }
function addDays(str, n){ const d = new Date(str+'T00:00:00'); d.setDate(d.getDate()+n); return fmt(d); }
function dayOfYear(d){ const start = new Date(d.getFullYear(),0,0); const diff = d - start; return Math.floor(diff / 86400000); }
function uid(){ return Math.random().toString(36).slice(2,10); }
function escapeHtml(str){ const d = document.createElement('div'); d.textContent = str; return d.innerHTML; }
function hexA(hex, alpha){ const r=parseInt(hex.slice(1,3),16), g=parseInt(hex.slice(3,5),16), b=parseInt(hex.slice(5,7),16); return `rgba(${r},${g},${b},${alpha})`; }

/* ---------------- auth flow ---------------- */
function mockLogin(provider){
  user = { name: provider === 'apple' ? 'Apple User' : 'Google User', method: provider };
  saveUser(user);
  enterApp();
}
function manualLogin(){
  const name = document.getElementById('login-name').value.trim() || 'Friend';
  user = { name, method: 'manual' };
  saveUser(user);
  enterApp();
}
function signOut(){
  clearUser();
  user = null;
  if (reminderTimeoutId) clearTimeout(reminderTimeoutId);
  document.getElementById('screen-app').classList.remove('active');
  document.getElementById('screen-login').classList.add('active');
}

function enterApp(){
  document.getElementById('screen-login').classList.remove('active');
  document.getElementById('screen-app').classList.add('active');

  loadSettings();
  document.getElementById('toggle-reminders').checked = settings.remindersOn;
  document.getElementById('reminder-time').value = settings.reminderTime;
  document.getElementById('toggle-quote-popup').checked = settings.quotePopupOn;
  document.getElementById('toggle-sound').checked = settings.soundOn;
  if (settings.remindersOn) scheduleReminder();

  const loaded = loadHabits();
  if (loaded && loaded.length){
    habits = loaded;
  } else if (!loaded) {
    habits = [
      { id: uid(), name:'Study', color:'#E10600', createdAt: todayStr(), log:{} },
      { id: uid(), name:'No alcohol', color:'#8B1E2F', createdAt: todayStr(), log:{} },
      { id: uid(), name:'No sugar', color:'#FF4D4D', createdAt: todayStr(), log:{} },
      { id: uid(), name:'No nicotine', color:'#B33A3A', createdAt: todayStr(), log:{} },
    ];
    saveHabits();
  } else {
    habits = [];
  }
  selectedId = habits.length ? habits[0].id : null;

  document.getElementById('user-name').textContent = user.name;
  document.getElementById('user-avatar').textContent = user.name.charAt(0).toUpperCase();
  const now = new Date();
  const hour = now.getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  document.getElementById('greeting').textContent = `${greet}, ${user.name.split(' ')[0]}`;
  document.getElementById('date-sub').textContent = now.toLocaleDateString(undefined, { weekday:'long', year:'numeric', month:'long', day:'numeric' });

  currentQuoteIndex = dayOfYear(now) % QUOTES.length;
  renderAll();
  maybePopIgnition();
}

/* ---------------- streak logic ---------------- */
function computeStats(habit){
  const today = todayStr();
  let cursor = habit.log[today] === 'done' ? today : addDays(today, -1);
  let current = 0;
  while (cursor >= habit.createdAt && habit.log[cursor] === 'done'){
    current++;
    cursor = addDays(cursor, -1);
  }
  let best = 0, run = 0, totalDone = 0;
  let d = habit.createdAt;
  while (d <= today){
    if (habit.log[d] === 'done'){ run++; totalDone++; if (run > best) best = run; }
    else { run = 0; }
    d = addDays(d, 1);
  }
  return { current, best: Math.max(best, current), totalDone };
}

/* ---------------- rendering ---------------- */
function renderAll(){
  renderQuoteCard();
  renderSidebar();
  renderOverview();
  renderHero();
  renderCalendar();
  renderHabitsGrid();
}

function renderQuoteCard(){
  document.getElementById('quote-text').textContent = QUOTES[currentQuoteIndex];
}
function rollQuote(){
  currentQuoteIndex = (currentQuoteIndex + 1 + Math.floor(Math.random()*3)) % QUOTES.length;
  renderQuoteCard();
}

function renderSidebar(){
  const list = document.getElementById('habit-list');
  list.innerHTML = '';
  habits.forEach(h => {
    const s = computeStats(h);
    const row = document.createElement('button');
    row.className = 'habit-row' + (h.id === selectedId ? ' active' : '');
    row.onclick = () => { selectedId = h.id; calMonth = new Date(); renderAll(); };
    row.innerHTML = `
      <div class="habit-dot" style="background:${h.color}">${h.name.charAt(0).toUpperCase()}</div>
      <div class="habit-meta">
        <div class="habit-name">${escapeHtml(h.name)}</div>
        <div class="habit-streak"><span class="mono">${s.current}</span> day streak</div>
      </div>`;
    list.appendChild(row);
  });
  if (!habits.length){
    list.innerHTML = `<div style="color:var(--text-dim); font-size:12.5px; padding:8px 4px;">No habits yet. Add your first one above.</div>`;
  }
}

function renderOverview(){
  document.getElementById('ov-active').textContent = habits.length;
  let longest = 0;
  habits.forEach(h => { const s = computeStats(h); if (s.current > longest) longest = s.current; });
  document.getElementById('ov-longest').textContent = longest;

  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const daysInMonth = new Date(y, m+1, 0).getDate();
  let perfect = 0;
  for (let day=1; day<=daysInMonth; day++){
    const dStr = fmt(new Date(y,m,day));
    if (dStr > todayStr()) break;
    const relevant = habits.filter(h => h.createdAt <= dStr);
    if (relevant.length && relevant.every(h => h.log[dStr] === 'done')) perfect++;
  }
  document.getElementById('ov-perfect').textContent = perfect;
}

function renderHero(){
  const card = document.getElementById('hero-card');
  const habit = habits.find(h => h.id === selectedId);
  if (!habit){
    card.innerHTML = `<div class="empty-state" style="width:100%;">
      <div class="serif">Nothing tracked yet</div>
      <div>Add a habit — studying, no alcohol, no sugar, no nicotine, or anything else you're working on.</div>
    </div>`;
    return;
  }
  const s = computeStats(habit);
  const weekProgress = habit.log[todayStr()] === 'done' ? 100 : Math.min(100, ((s.current % 7) / 7) * 100);
  const pct = s.current === 0 ? 0 : (weekProgress === 0 ? 100 : weekProgress);
  const ringsCompleted = Math.min(4, Math.floor(s.current / 7));
  const loggedToday = habit.log[todayStr()] === 'done';
  const missedToday = habit.log[todayStr()] === 'missed';

  let decorRings = '';
  for (let i=0;i<ringsCompleted;i++){
    const inset = 14 + (i+1)*10;
    decorRings += `<div class="ring-decor" style="inset:${inset}px; border:1.5px solid ${hexA(habit.color,0.35)}; border-radius:50%;"></div>`;
  }

  card.innerHTML = `
    <div class="ring-wrap">
      <div class="ring-progress" style="background:conic-gradient(${habit.color} ${pct}%, rgba(255,255,255,0.08) ${pct}%);"></div>
      ${decorRings}
      <div class="ring-hole">
        <div class="ring-num mono">${s.current}</div>
        <div class="ring-word">day streak</div>
      </div>
    </div>
    <div class="hero-info">
      <div class="hero-habit-name serif">${escapeHtml(habit.name)}</div>
      <div class="hero-stats">
        <div><div class="hero-stat-num mono">${s.best}</div><div class="hero-stat-label">Best streak</div></div>
        <div><div class="hero-stat-num mono">${Math.floor(s.current/7)}w ${s.current%7}d</div><div class="hero-stat-label">In weeks</div></div>
        <div><div class="hero-stat-num mono">${s.totalDone}</div><div class="hero-stat-label">Total days logged</div></div>
      </div>
      <div class="hero-actions">
        <button class="btn pill-btn pill-done ${loggedToday ? 'logged':''}" onclick="setToday('${habit.id}','done')">${loggedToday ? '✓ Logged today' : 'Log today'}</button>
        <button class="btn pill-btn pill-miss" onclick="setToday('${habit.id}','missed')">${missedToday ? 'Marked missed' : 'Mark missed'}</button>
        <button class="btn pill-btn" style="background:transparent;color:#ff9d90;border:1px solid var(--line);" onclick="deleteHabit('${habit.id}')">Remove habit</button>
      </div>
      <div class="hero-empty-hint">Tap any past day on the calendar below to log it too.</div>
    </div>
  `;
}

function setToday(id, status){
  const habit = habits.find(h => h.id === id);
  const today = todayStr();
  const wasDone = habit.log[today] === status;
  habit.log[today] = wasDone ? undefined : status;
  if (habit.log[today] === undefined) delete habit.log[today];
  saveHabits();
  if (status === 'done' && !wasDone && settings.soundOn) playChime();
  renderAll();
}

function toggleDay(id, dateStr){
  if (dateStr > todayStr()) return;
  const habit = habits.find(h => h.id === id);
  if (dateStr < habit.createdAt) return;
  const cur = habit.log[dateStr];
  const next = cur === undefined ? 'done' : cur === 'done' ? 'missed' : undefined;
  if (next === undefined) delete habit.log[dateStr]; else habit.log[dateStr] = next;
  saveHabits();
  if (next === 'done' && settings.soundOn) playChime();
  renderAll();
}

function renderCalendar(){
  const habit = habits.find(h => h.id === selectedId);
  const grid = document.getElementById('cal-grid');
  const title = document.getElementById('cal-title');
  grid.innerHTML = '';
  if (!habit){ title.textContent = '—'; return; }

  title.textContent = calMonth.toLocaleDateString(undefined, { month:'long', year:'numeric' });
  DOW.forEach(d => {
    const el = document.createElement('div');
    el.className = 'cal-dow';
    el.textContent = d;
    grid.appendChild(el);
  });

  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const firstDow = new Date(y,m,1).getDay();
  const daysInMonth = new Date(y,m+1,0).getDate();
  const today = todayStr();

  for (let i=0;i<firstDow;i++){
    const el = document.createElement('div');
    el.className = 'cal-cell empty';
    grid.appendChild(el);
  }
  for (let day=1; day<=daysInMonth; day++){
    const dStr = fmt(new Date(y,m,day));
    const status = habit.log[dStr];
    const el = document.createElement('div');
    const isFuture = dStr > today;
    const isBeforeStart = dStr < habit.createdAt;
    el.className = 'cal-cell' + (status==='done'?' done':'') + (status==='missed'?' missed':'') + (dStr===today?' today':'') + ((!isFuture && !isBeforeStart) ? ' clickable':'');
    if (status === 'done') el.style.background = habit.color;
    el.textContent = day;
    if (!isFuture && !isBeforeStart) el.onclick = () => toggleDay(habit.id, dStr);
    grid.appendChild(el);
  }
}

function navMonth(delta){
  calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth()+delta, 1);
  renderCalendar();
}

function renderHabitsGrid(){
  const grid = document.getElementById('habits-grid');
  grid.innerHTML = '';
  if (!habits.length){
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
      <div class="serif">This is where your habits will live</div>
      <div>Studying, sobriety, quitting sugar or nicotine — add whatever you're working on.</div>
    </div>`;
    return;
  }
  habits.forEach(h => {
    const s = computeStats(h);
    const card = document.createElement('div');
    card.className = 'habit-card';
    card.onclick = () => { selectedId = h.id; calMonth = new Date(); renderAll(); };
    let dots = '';
    for (let i=6;i>=0;i--){
      const dStr = addDays(todayStr(), -i);
      const st = h.log[dStr];
      const bg = st === 'done' ? h.color : st === 'missed' ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.07)';
      dots += `<div class="wdot" style="background:${bg}"></div>`;
    }
    card.innerHTML = `
      <div class="habit-card-top">
        <div class="habit-dot" style="background:${h.color}">${h.name.charAt(0).toUpperCase()}</div>
        <div class="habit-name">${escapeHtml(h.name)}</div>
      </div>
      <div class="hc-streak mono">${s.current} <span style="font-size:12px;color:var(--text-dim);font-family:'Inter',sans-serif;font-weight:500;">day streak · best ${s.best}</span></div>
      <div class="week-dots">${dots}</div>
    `;
    grid.appendChild(card);
  });
}

/* ---------------- add / delete habit modal ---------------- */
function openModal(){
  pickedColor = PALETTE[Math.floor(Math.random()*PALETTE.length)];
  document.getElementById('habit-name-input').value = '';
  const row = document.getElementById('color-row');
  row.innerHTML = '';
  PALETTE.forEach(c => {
    const sw = document.createElement('div');
    sw.className = 'swatch' + (c===pickedColor?' selected':'');
    sw.style.background = c;
    sw.onclick = () => { pickedColor = c; document.querySelectorAll('.swatch').forEach(s=>s.classList.remove('selected')); sw.classList.add('selected'); };
    row.appendChild(sw);
  });
  document.getElementById('modal-backdrop').classList.add('active');
}
function closeModal(){ document.getElementById('modal-backdrop').classList.remove('active'); }
function fillHabit(name){ document.getElementById('habit-name-input').value = name; }

function addHabit(){
  const name = document.getElementById('habit-name-input').value.trim();
  if (!name) return;
  const h = { id: uid(), name, color: pickedColor, createdAt: todayStr(), log:{} };
  habits.push(h);
  selectedId = h.id;
  saveHabits();
  closeModal();
  renderAll();
}

function deleteHabit(id){
  habits = habits.filter(h => h.id !== id);
  if (selectedId === id) selectedId = habits.length ? habits[0].id : null;
  saveHabits();
  renderAll();
}

/* ---------------- settings ---------------- */
function openSettings(){
  document.getElementById('settings-backdrop').classList.add('active');
  updateNotifStatus();
}
function closeSettings(){ document.getElementById('settings-backdrop').classList.remove('active'); }

function updateNotifStatus(){
  const el = document.getElementById('notif-status');
  if (!('Notification' in window)){
    el.textContent = 'This browser does not support notifications.';
    return;
  }
  if (Notification.permission === 'denied'){
    el.textContent = 'Notifications are blocked in your browser settings. Enable them for this site to receive reminders.';
  } else if (Notification.permission === 'granted'){
    el.textContent = 'Notifications are enabled. Reminders only fire while this page is open in a tab.';
  } else {
    el.textContent = 'Turn on reminders to be asked for notification permission.';
  }
}

function onToggleReminders(){
  const on = document.getElementById('toggle-reminders').checked;
  if (on){
    if (!('Notification' in window)){
      alert('This browser does not support notifications.');
      document.getElementById('toggle-reminders').checked = false;
      return;
    }
    Notification.requestPermission().then(perm => {
      if (perm === 'granted'){
        settings.remindersOn = true;
        saveSettings();
        scheduleReminder();
      } else {
        settings.remindersOn = false;
        document.getElementById('toggle-reminders').checked = false;
        saveSettings();
      }
      updateNotifStatus();
    });
  } else {
    settings.remindersOn = false;
    saveSettings();
    if (reminderTimeoutId) clearTimeout(reminderTimeoutId);
    updateNotifStatus();
  }
}

function onReminderTimeChange(){
  settings.reminderTime = document.getElementById('reminder-time').value;
  saveSettings();
  if (settings.remindersOn) scheduleReminder();
}

function onToggleQuotePopup(){
  settings.quotePopupOn = document.getElementById('toggle-quote-popup').checked;
  saveSettings();
}

function onToggleSound(){
  settings.soundOn = document.getElementById('toggle-sound').checked;
  saveSettings();
  if (settings.soundOn) playChime();
}

function clearAllData(){
  if (!confirm('This clears every habit and every logged day. This cannot be undone. Continue?')) return;
  habits = [];
  selectedId = null;
  saveHabits();
  closeSettings();
  renderAll();
}

/* ---------------- reminder scheduling ----------------
   Note: browser notifications can only fire while this tab
   is open. For true background/push notifications on mobile
   or when the browser is closed, you'd need a service worker
   plus a push server — outside the scope of a static file.
------------------------------------------------------- */
function scheduleReminder(){
  if (reminderTimeoutId) clearTimeout(reminderTimeoutId);
  if (!settings.remindersOn || Notification.permission !== 'granted') return;

  const [hh, mm] = settings.reminderTime.split(':').map(Number);
  const now = new Date();
  let next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  const delay = next - now;

  reminderTimeoutId = setTimeout(() => {
    fireReminderNotification();
    scheduleReminder(); // queue up tomorrow's
  }, delay);
}

function fireReminderNotification(){
  const quote = QUOTES[dayOfYear(new Date()) % QUOTES.length];
  new Notification('The New Me — Daily Ignition', {
    body: `${quote} Don't miss today's log.`,
    icon: undefined,
  });
}

function sendTestNotification(){
  if (!('Notification' in window)){
    alert('This browser does not support notifications.');
    return;
  }
  if (Notification.permission === 'granted'){
    new Notification('The New Me', { body: 'This is what your daily reminder will look like.' });
  } else {
    Notification.requestPermission().then(perm => {
      if (perm === 'granted') new Notification('The New Me', { body: 'This is what your daily reminder will look like.' });
      updateNotifStatus();
    });
  }
}

/* ---------------- daily ignition popup ---------------- */
function maybePopIgnition(){
  if (!settings.quotePopupOn) return;
  const last = localStorage.getItem(LS_LAST_QUOTE_SHOWN);
  const today = todayStr();
  if (last === today) return;
  document.getElementById('ignition-text').textContent = QUOTES[currentQuoteIndex];
  document.getElementById('ignition-backdrop').classList.add('active');
  localStorage.setItem(LS_LAST_QUOTE_SHOWN, today);
}
function closeIgnition(){ document.getElementById('ignition-backdrop').classList.remove('active'); }

/* ---------------- sound (Web Audio, no external files) ---------------- */
let audioCtx = null;
function playChime(){
  try{
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(440, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15);
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, audioCtx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.35);
    o.connect(g); g.connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + 0.4);
  } catch(e){ /* audio not available, fail silently */ }
}

/* ---------------- init ---------------- */
(function init(){
  const u = loadUser();
  if (u){ user = u; enterApp(); }
})();
