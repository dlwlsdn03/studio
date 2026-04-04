// Ã¢â€â‚¬Ã¢â€â‚¬ THEME Ã¢â€â‚¬Ã¢â€â‚¬
const THEME_KEY = 'studio-theme';
const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
let themeMode = loadThemeMode();

function loadThemeMode(){
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
}

function resolveTheme(mode = themeMode){
  return mode === 'system' ? (systemThemeQuery.matches ? 'dark' : 'light') : mode;
}

function applyTheme(mode = themeMode){
  themeMode = mode;
  document.documentElement.classList.toggle('dark', resolveTheme(mode) === 'dark');
  syncThemeColor();
  syncThemeUI();
}

function syncThemeColor(){
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if(!themeColorMeta) return;
  themeColorMeta.setAttribute('content', resolveTheme() === 'dark' ? '#141646' : '#ffffff');
}

function syncThemeUI(){
  const trigger = document.getElementById('themeTrigger');
  if(trigger){
    const resolved = resolveTheme();
    const label = themeMode === 'system'
      ? `Theme: System (${resolved})`
      : `Theme: ${themeMode[0].toUpperCase()}${themeMode.slice(1)}`;
    trigger.title = label;
    trigger.setAttribute('aria-label', label);
    trigger.setAttribute('aria-expanded', String(document.getElementById('themeDropdown')?.classList.contains('open') ?? false));
  }
  ['light','dark','system'].forEach(mode => {
    const option = document.getElementById(`themeOpt-${mode}`);
    if(option) option.classList.toggle('selected', themeMode === mode);
  });
}

function setThemeMode(mode){
  localStorage.setItem(THEME_KEY, mode);
  applyTheme(mode);
}

function setThemeModeFromDropdown(mode){
  setThemeMode(mode);
  closeAllMenus();
}

function toggleThemeMenu(){
  const dd = document.getElementById('themeDropdown');
  const tr = document.getElementById('themeTrigger');
  if(!dd || !tr) return;
  if(dd.classList.contains('open')){ closeAllMenus(); return; }
  openMenu(dd, tr, true, false);
  syncThemeUI();
}

systemThemeQuery.addEventListener('change', () => {
  if(themeMode === 'system') applyTheme('system');
});

// Ã¢â€â‚¬Ã¢â€â‚¬ SIDEBAR Ã¢â€â‚¬Ã¢â€â‚¬
const mobileSidebarQuery = window.matchMedia('(max-width: 768px)');
let desktopSidebarOpen = true;
let mobileSidebarOpen = false;

function isMobileSidebar(){
  return mobileSidebarQuery.matches;
}

function syncSidebarState(){
  const app = document.querySelector('.app');
  const sidebar = document.getElementById('sidebar');
  const toggle = document.querySelector('.sidebar-toggle');

  if(!app || !sidebar || !toggle) return;

  const mobile = isMobileSidebar();
  app.classList.toggle('is-mobile', mobile);
  app.classList.toggle('mobile-sidebar-open', mobile && mobileSidebarOpen);
  sidebar.classList.toggle('closed', !mobile && !desktopSidebarOpen);
  toggle.setAttribute('aria-expanded', String(mobile ? mobileSidebarOpen : desktopSidebarOpen));
}

function toggleSidebar(){
  if(isMobileSidebar()) mobileSidebarOpen = !mobileSidebarOpen;
  else desktopSidebarOpen = !desktopSidebarOpen;
  syncSidebarState();
}

function closeSidebar(){
  if(isMobileSidebar()) mobileSidebarOpen = false;
  else desktopSidebarOpen = false;
  syncSidebarState();
}

// Ã¢â€â‚¬Ã¢â€â‚¬ SETTINGS Ã¢â€â‚¬Ã¢â€â‚¬
let settingsOpen = false;
function toggleSettings(){
  settingsOpen = !settingsOpen;
  document.getElementById('settingsPanel').classList.toggle('open', settingsOpen);
  document.getElementById('settingsToggle').classList.toggle('active', settingsOpen);
}

const SETTINGS_KEY = 'studio-settings';
const DEFAULT_CONFIG = {
  llmUrl: 'https://api.rickey.co.nz/v1',
  llmModel: 'local-model',
  systemPrompt: 'You are a helpful, friendly assistant. Keep responses conversational and concise.',
  splitStrategy: 'smart',
  bubbleDelay: '380',
  comfyUrl: 'https://api.rickey.co.nz/comfy',
  comfyModel: 'v1-5-pruned-emaonly.ckpt',
  comfyWorkflow: '',
  ttsUrl: 'https://api.rickey.co.nz/tts',
  ttsVoice: 'af_sky',
  ttsEngine: 'kokoro'
};
const SETTINGS_IDS = [
  'systemPrompt'
];

let mode = 'chat';
let thinkingEnabled = true;
let isGenerating = false;
let currentAudio = null;
let activeTtsBtn = null;

function cfg(id){
  const field = document.getElementById(id);
  if(field) return field.value;
  return DEFAULT_CONFIG[id] ?? '';
}

function sleep(ms){
  return new Promise(resolve => setTimeout(resolve, ms));
}

function scrollBottom(){
  const messages = document.getElementById('messages');
  messages.scrollTop = messages.scrollHeight;
}

function autoResize(el){
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 160) + 'px';
}

function hideEmpty(){
  document.getElementById('emptyState')?.remove();
  updateComposerLayout();
}

function showToast(message){
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove('show'), 1800);
}

function loadSettings(){
  try {
    return { ...DEFAULT_CONFIG, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function saveSettings(){
  const values = Object.fromEntries(SETTINGS_IDS.map(id => [id, cfg(id)]));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(values));
}

function initSettings(){
  const saved = loadSettings();
  SETTINGS_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (saved[id] !== undefined) el.value = saved[id];
    if(el.tagName === 'TEXTAREA') autoResize(el);
    el.addEventListener('input', () => {
      if(el.tagName === 'TEXTAREA') autoResize(el);
      saveSettings();
    });
    el.addEventListener('change', saveSettings);
  });
}

function getEmptyStateMarkup(){
  return '<div class="empty-state" id="emptyState"></div>';
}

function updateComposerLayout(){
  const main = document.querySelector('.main');
  const isNewChat = !activeId && history.length === 0;
  main.classList.toggle('composer-centered', isNewChat);
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
// FIX 4: IndexedDB storage (replaces localStorage for history)
// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
const DB_NAME = 'studio-db', DB_VER = 1;
let _db = null;

function openDB(){
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath:'id' });
      if (!db.objectStoreNames.contains('history'))  db.createObjectStore('history',  { keyPath:'id' });
    };
    req.onsuccess = e => { _db = e.target.result; resolve(_db); };
    req.onerror   = () => reject(req.error);
  });
}

function dbPut(store, value){
  return openDB().then(db => new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value);
    tx.oncomplete = () => res();
    tx.onerror    = () => rej(tx.error);
  }));
}

function dbGet(store, key){
  return openDB().then(db => new Promise((res, rej) => {
    const req = db.transaction(store).objectStore(store).get(key);
    req.onsuccess = () => res(req.result);
    req.onerror   = () => rej(req.error);
  }));
}

function dbDelete(store, key){
  return openDB().then(db => new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => res();
    tx.onerror    = () => rej(tx.error);
  }));
}

function dbGetAll(store){
  return openDB().then(db => new Promise((res, rej) => {
    const req = db.transaction(store).objectStore(store).getAll();
    req.onsuccess = () => res(req.result);
    req.onerror   = () => rej(req.error);
  }));
}

// Ã¢â€â‚¬Ã¢â€â‚¬ CHAT SESSIONS Ã¢â€â‚¬Ã¢â€â‚¬
let sessions = [];
let activeId  = null;
let history   = [];

async function loadSessionsFromDB(){
  sessions = await dbGetAll('sessions');
  sessions.sort((a,b) => b.ts - a.ts);
  renderHistory();
}

async function saveSessions(){
  // sessions array is the source of truth; each session is stored individually
  // (already persisted on create/delete Ã¢â‚¬â€ nothing extra needed here)
}

// FIX 1: thumbnail helper Ã¢â‚¬â€ resize image to 200px before storing
function makeThumbnail(dataUrl, mimeType){
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const MAX = 200;
      const scale = Math.min(MAX/img.width, MAX/img.height, 1);
      const canvas = document.createElement('canvas');
      canvas.width  = Math.round(img.width  * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL(mimeType, 0.7));
    };
    img.src = dataUrl;
  });
}

async function saveHistory(){
  if (!activeId) return;
  // Store slim history: keep text, store thumbnails for images
  const slim = await Promise.all(history.map(async msg => {
    if (Array.isArray(msg.content)) {
      const slimContent = await Promise.all(msg.content.map(async c => {
        if (c.type === 'image_url' && c.image_url.url.startsWith('data:')) {
          const mime = c.image_url.url.split(';')[0].replace('data:','');
          const thumb = await makeThumbnail(c.image_url.url, mime);
          return { type:'image_url', image_url:{ url: thumb } };
        }
        return c;
      }));
      return { ...msg, content: slimContent };
    }
    return msg;
  }));
  await dbPut('history', { id: activeId, messages: slim });
}

async function loadStoredHistory(id){
  const record = await dbGet('history', id);
  return record ? record.messages : [];
}

function newChat(){
  history   = [];
  activeId  = null;
  document.getElementById('messages').innerHTML = getEmptyStateMarkup();
  renderHistory();
  updateComposerLayout();
  if(isMobileSidebar()) closeSidebar();
}

async function startSession(firstMessage){
  const id    = Date.now().toString();
  const title = firstMessage.slice(0, 42) + (firstMessage.length > 42 ? '...' : '');
  const sess  = { id, title, ts: Date.now() };
  sessions.unshift(sess);
  await dbPut('sessions', sess);
  activeId = id;
  renderHistory();
  updateComposerLayout();
}

async function deleteSession(id, e){
  e.stopPropagation();
  sessions = sessions.filter(s => s.id !== id);
  await dbDelete('sessions', id);
  await dbDelete('history',  id);
  if (activeId === id) newChat();
  else renderHistory();
}

// FIX 3: diff-based renderHistory to avoid full DOM churn
let _renderedSessionIds = [];
function renderHistory(){
  const list   = document.getElementById('historyList');
  const nowIds = sessions.map(s => s.id + (s.id===activeId?'*':''));

  // Full re-render only when structure changes (add/delete/active change)
  if (JSON.stringify(nowIds) === JSON.stringify(_renderedSessionIds)) return;
  _renderedSessionIds = nowIds;

  if (!sessions.length){
    list.innerHTML = '<div class="history-section-label" style="color:var(--muted2);font-size:10px;padding:12px 8px;">No chats yet</div>';
    return;
  }
  const now     = Date.now();
  const today   = sessions.filter(s => now - s.ts <  86400000);
  const earlier = sessions.filter(s => now - s.ts >= 86400000);
  let html = '';
  if (today.length)   { html += '<div class="history-section-label">Today</div>';   today.forEach(s   => html += historyItemHTML(s)); }
  if (earlier.length) { html += '<div class="history-section-label">Earlier</div>'; earlier.forEach(s => html += historyItemHTML(s)); }
  list.innerHTML = html;
}

function historyItemHTML(s){
  const active = s.id === activeId ? ' active' : '';
  return `<div class="history-item${active}" style="position:relative" onclick="loadSession('${s.id}')">
    <span class="history-item-text">${s.title}</span>
    <div class="history-menu" onclick="event.stopPropagation()" onmousedown="event.stopPropagation()">
      <button class="history-menu-btn" aria-label="Open chat actions" onclick="toggleHistoryMenu('${s.id}',event)">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8"></circle>
          <circle cx="12" cy="12" r="1.8"></circle>
          <circle cx="19" cy="12" r="1.8"></circle>
        </svg>
      </button>
      <div class="history-menu-dropdown" id="hmenu-${s.id}">
        <button class="history-menu-item danger" onclick="deleteSession('${s.id}',event)">Delete</button>
      </div>
    </div>
  </div>`;
}

async function loadSession(id){
  activeId = id;
  history  = await loadStoredHistory(id);
  const container = document.getElementById('messages');
  container.innerHTML = '';
  if (!history.length){
    container.innerHTML = getEmptyStateMarkup();
    updateComposerLayout();
    renderHistory(); scrollBottom(); return;
  }
  history.forEach(msg => {
    if (msg.role === 'user'){
      if (Array.isArray(msg.content)){
        const text   = msg.content.find(c => c.type==='text')?.text || '';
        const images = msg.content.filter(c => c.type==='image_url').map(c => ({ dataUrl: c.image_url.url, base64:'', mimeType:'' }));
        addUserBubbles([text], images);
      } else {
        addUserBubbles([msg.content]);
      }
    } else if (msg.role === 'assistant'){
      const group = document.createElement('div');
      group.className = 'bubble-group ai';
      splitIntoChunks(msg.content).forEach(chunk => {
        const row = document.createElement('div'); row.className = 'bubble-row';
        const b   = document.createElement('div'); b.className = 'bubble ai-bubble';
        b.style.cssText = 'animation:none;opacity:1;transform:none;';
        b.textContent   = chunk;
        const btn = document.createElement('button'); btn.className = 'tts-btn'; btn.title = 'Read aloud';
        btn.innerHTML = '<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
        btn.addEventListener('click', () => handleTTS(chunk, btn));
        row.appendChild(b); row.appendChild(btn); group.appendChild(row);
      });
      container.appendChild(group);
    }
  });
  renderHistory(); scrollBottom();
  updateComposerLayout();
  if(isMobileSidebar()) closeSidebar();
}


// Ã¢â€â‚¬Ã¢â€â‚¬ UNIFIED MENU SYSTEM Ã¢â€â‚¬Ã¢â€â‚¬
// One active menu at a time. Uses fixed positioning so overflow:hidden never clips it.

let _activeMenu = null; // { dd, tr, alignRight, placeBelow }

function positionMenu(dd, tr, alignRight=false, placeBelow=false){
  const gap = 8;
  const margin = 12;

  dd.style.visibility = 'hidden';
  dd.style.position = 'fixed';
  dd.style.top = '0px';
  dd.style.left = '0px';
  dd.style.right = 'auto';
  dd.style.bottom = 'auto';

  const h = dd.offsetHeight;
  const w = dd.offsetWidth;
  const r = tr.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const topAbove = r.top - h - gap;
  const topBelow = r.bottom + gap;
  let top = placeBelow ? topBelow : topAbove;

  if(top < margin){
    top = Math.min(topBelow, vh - h - margin);
  } else if(top + h > vh - margin){
    top = Math.max(margin, topAbove);
  }

  let left = alignRight ? r.right - w : r.left;
  left = Math.min(Math.max(left, margin), vw - w - margin);

  dd.style.top = `${top}px`;
  dd.style.left = `${left}px`;
  dd.style.visibility = '';
}

function openMenu(dd, tr, alignRight=false, placeBelow=false){
  closeAllMenus();
  dd.classList.add('open');
  tr.classList.add('open');
  positionMenu(dd, tr, alignRight, placeBelow);
  _activeMenu = { dd, tr, alignRight, placeBelow };
}

function closeAllMenus(){
  if(_activeMenu){
    _activeMenu.dd.classList.remove('open');
    _activeMenu.tr.classList.remove('open');
    _activeMenu.dd.style.position = '';
    _activeMenu.dd.style.top = '';
    _activeMenu.dd.style.left = '';
    _activeMenu.dd.style.right = '';
    _activeMenu.dd.style.bottom = '';
    _activeMenu.dd.style.visibility = '';
    if(_activeMenu.tr.id === 'themeTrigger') _activeMenu.tr.setAttribute('aria-expanded', 'false');
    _activeMenu = null;
  }
  document.querySelectorAll('.history-menu-dropdown.open').forEach(el => el.classList.remove('open'));
}

// Global click: close menus unless click is inside an open menu or its trigger
document.addEventListener('click', (e) => {
  if(_activeMenu && !_activeMenu.dd.contains(e.target) && !_activeMenu.tr.contains(e.target)){
    closeAllMenus();
  }
  if(!e.target.closest('.history-menu')){
    document.querySelectorAll('.history-menu-dropdown.open').forEach(el => el.classList.remove('open'));
  }
});

window.addEventListener('resize', () => {
  syncSidebarState();
  if(_activeMenu){
    positionMenu(_activeMenu.dd, _activeMenu.tr, _activeMenu.alignRight, _activeMenu.placeBelow);
  }
});

mobileSidebarQuery.addEventListener('change', syncSidebarState);

document.addEventListener('keydown', (e) => {
  if(e.key === 'Escape' && isMobileSidebar() && mobileSidebarOpen){
    closeSidebar();
  }
});

// Ã¢â€â‚¬Ã¢â€â‚¬ HISTORY MENU Ã¢â€â‚¬Ã¢â€â‚¬
function toggleHistoryMenu(id, e){
  e.stopPropagation();
  const menu = document.getElementById('hmenu-'+id);
  if(!menu) return;
  const isOpen = menu.classList.contains('open');
  document.querySelectorAll('.history-menu-dropdown.open').forEach(el => el.classList.remove('open'));
  if(!isOpen) menu.classList.add('open');
}


function toggleModeMenu(){
  const dd = document.getElementById('modeDropdown');
  const tr = document.getElementById('modeTrigger');
  if(!dd || !tr) return;
  if(dd.classList.contains('open')){ closeAllMenus(); return; }
  closeAllMenus();
  dd.classList.add('open');
  tr.classList.add('open');
  _activeMenu = { dd, tr, alignRight: false, placeBelow: false };
}

function toggleComposerMenu(){
  const dd = document.getElementById('mobileComposerMenu');
  const tr = document.getElementById('mobileComposerTrigger');
  if(!dd || !tr) return;
  if(dd.classList.contains('open')){ closeAllMenus(); return; }
  closeAllMenus();
  dd.classList.add('open');
  tr.classList.add('open');
  _activeMenu = { dd, tr, alignRight: false, placeBelow: true };
}

function triggerFilePickerFromMenu(){
  document.getElementById('fileInput')?.click();
  closeAllMenus();
}

function toggleThinking(){
  thinkingEnabled = !thinkingEnabled;
  document.getElementById('thinkingLabel').textContent = thinkingEnabled ? 'Thinking On' : 'Thinking Off';
  document.getElementById('thinkingToggle').classList.toggle('active', thinkingEnabled);
  document.getElementById('thinkingToggle').setAttribute('aria-pressed', String(thinkingEnabled));
  syncMobileComposerMenu();
}
function setModeFromDropdown(m){
  setMode(m);
  closeAllMenus();
}
function setModeFromComposerMenu(m){
  setMode(m);
  closeAllMenus();
}
function toggleThinkingFromMenu(){
  toggleThinking();
  closeAllMenus();
}
function setMode(m){
  mode=m;
  document.getElementById('modeLabel').textContent = m==='chat'?'Chat':'Image';
  document.getElementById('mopt-chat').classList.toggle('selected', m==='chat');
  document.getElementById('mopt-image').classList.toggle('selected', m==='image');
  document.getElementById('inputBox').placeholder = m==='chat'?'Message...':'Describe an image...';
  syncMobileComposerMenu();
}

function syncMobileComposerMenu(){
  const chatBtn = document.getElementById('mobileModeChat');
  const imageBtn = document.getElementById('mobileModeImage');
  const thinkingBtn = document.getElementById('mobileThinkingToggle');
  const thinkingLabel = document.getElementById('mobileThinkingLabel');

  if(chatBtn) chatBtn.classList.toggle('selected', mode === 'chat');
  if(imageBtn) imageBtn.classList.toggle('selected', mode === 'image');
  if(thinkingBtn) thinkingBtn.classList.toggle('selected', thinkingEnabled);
  if(thinkingLabel) thinkingLabel.textContent = thinkingEnabled ? 'Thinking On' : 'Thinking Off';
}
function setImageMode(p){ setMode('image'); const i=document.getElementById('inputBox'); i.value=p; autoResize(i); }
function sendSuggestion(t){ document.getElementById('inputBox').value=t; handleSend(); }
function handleKey(e){ if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();handleSend();} }
function canSend(){
  const sendBtn = document.getElementById('sendBtn');
  const wrap = document.getElementById('sendWrap');
  return !!sendBtn && !sendBtn.disabled && !wrap?.classList.contains('unavailable');
}

// Ã¢â€â‚¬Ã¢â€â‚¬ SEND Ã¢â€â‚¬Ã¢â€â‚¬
async function handleSend(){
  if(isGenerating) return;
  if(!canSend()){
    showToast('Studio is offline');
    return;
  }
  const input=document.getElementById('inputBox');
  const text=input.value.trim(); if(!text) return;
  input.value=''; input.style.height='auto';
  hideEmpty();
  if(!activeId) await startSession(text);
  if(mode==='image') await handleImageGen(text); else await handleChat(text);
}

// Ã¢â€â‚¬Ã¢â€â‚¬ CHAT Ã¢â€â‚¬Ã¢â€â‚¬
async function handleChat(text){
  isGenerating=true; document.getElementById('sendBtn').disabled=true;
  const images=[...pendingImages]; pendingImages=[]; renderImagePreviews();
  addUserBubbles([text], images);
  let userContent;
  if(images.length){
    userContent=[
      ...images.map(img=>({ type:'image_url', image_url:{ url:`data:${img.mimeType};base64,${img.base64}` } })),
      { type:'text', text }
    ];
  } else { userContent=text; }
  history.push({ role:'user', content:userContent });
  const typingEl=addTypingIndicator(); scrollBottom();
  try{
    const res=await fetch(`${cfg('llmUrl')}/chat/completions`,{
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        model: cfg('llmModel')||'local-model',
        messages: [{role:'system',content:cfg('systemPrompt')},...history],
        temperature: 0.7,
        max_tokens: thinkingEnabled ? 8192 : 1024,
        stream: false,
        ...(thinkingEnabled ? { enable_thinking: true } : {})
      })
    });
    if(!res.ok){
      let errMsg;
      if      (res.status===503) errMsg='No model loaded in LM Studio. Load a model first and try again.';
      else if (res.status===400) errMsg='Bad request - check your model name in settings.';
      else if (res.status===404) errMsg='Endpoint not found - check your API base URL in settings.';
      else {
        let body=''; try{ const j=await res.json(); body=j.error?.message||''; }catch{}
        errMsg=`LM Studio returned an error (${res.status})${body?': '+body:''}`;
      }
      throw new Error(errMsg);
    }
    const data=await res.json();
    const reply=data.choices?.[0]?.message?.content||'(no response)';
    history.push({ role:'assistant', content:reply });
    typingEl.remove(); await renderAIBubbles(reply);
    await saveHistory();
  } catch(err){
    typingEl.remove();
    const msg=err.message&&err.message.length<200 ? err.message : `Could not reach LM Studio at ${cfg('llmUrl')}. Make sure the local server is running.`;
    await renderAIBubbles(msg);
  } finally {
    isGenerating=false; document.getElementById('sendBtn').disabled=false;
  }
}

// Ã¢â€â‚¬Ã¢â€â‚¬ SPLITTING Ã¢â€â‚¬Ã¢â€â‚¬
function splitIntoChunks(text){
  const s=cfg('splitStrategy');
  if(s==='paragraph') return text.split(/\n{2,}/).map(x=>x.trim()).filter(Boolean);
  if(s==='sentence')  return splitBySentence(text);
  const paras=text.split(/\n{2,}/).map(x=>x.trim()).filter(Boolean);
  return paras.length>1 ? paras.slice(0,6) : splitBySentence(text);
}
function splitBySentence(text){
  const abbrevs=/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|vs|etc|e\.g|i\.e|fig|approx|dept|est|govt|inc|ltd|corp|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/i;
  const tokens=text.split(/(?<=[.!?])\s+(?=[A-Z"])/);
  const sentences=[]; let current='';
  for(const token of tokens){
    if(abbrevs.test(token.replace(/[.!?]+$/,''))){ current+=(current?' ':'')+token; }
    else{
      current+=(current?' ':'')+token;
      if(current.length>30||/[!?]$/.test(current.trim())){ sentences.push(current.trim()); current=''; }
    }
  }
  if(current.trim()) sentences.push(current.trim());
  return sentences.filter(Boolean).length ? sentences.filter(Boolean) : [text];
}
async function renderAIBubbles(text){
  const delay=parseInt(cfg('bubbleDelay'))||380;
  const chunks=splitIntoChunks(text);
  const group=document.createElement('div'); group.className='bubble-group ai';
  document.getElementById('messages').appendChild(group);
  for(let i=0;i<chunks.length;i++){
    if(i>0) await sleep(delay);
    if(i>0){ const m=addMiniTyping(group); await sleep(160); m.remove(); }
    addBubbleToGroup(group,chunks[i],'ai'); scrollBottom();
  }
}
function addBubbleToGroup(group,text,type){
  const row=document.createElement('div'); row.className='bubble-row';
  const b=document.createElement('div'); b.className=`bubble ${type}-bubble`; b.textContent=text;
  if(type==='ai'){
    const btn=document.createElement('button'); btn.className='tts-btn'; btn.title='Read aloud';
    btn.innerHTML='<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    btn.addEventListener('click',()=>handleTTS(text,btn));
    row.appendChild(b); row.appendChild(btn);
  } else row.appendChild(b);
  group.appendChild(row);
}
function addUserBubbles(chunks,images=[]){
  const group=document.createElement('div'); group.className='bubble-group user';
  chunks.forEach((text,i)=>{
    const row=document.createElement('div'); row.className='bubble-row';
    const b=document.createElement('div'); b.className='bubble user-bubble';
    b.style.animationDelay=`${i*50}ms`;
    if(i===0&&images.length){
      images.forEach(img=>{ const el=document.createElement('img'); el.src=img.dataUrl; el.className='bubble-img'; b.appendChild(el); });
      if(text){ b.appendChild(document.createTextNode(text)); }
    } else { b.textContent=text; }
    row.appendChild(b); group.appendChild(row);
  });
  document.getElementById('messages').appendChild(group); scrollBottom();
}
function addTypingIndicator(){
  const g=document.createElement('div'); g.className='bubble-group ai';
  const ind=document.createElement('div'); ind.className='typing-indicator';
  ind.innerHTML='<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';
  g.appendChild(ind); document.getElementById('messages').appendChild(g); scrollBottom(); return g;
}
function addMiniTyping(group){
  const ind=document.createElement('div'); ind.className='typing-indicator';
  ind.style.cssText='margin:2px 0;padding:7px 11px;';
  ind.innerHTML='<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';
  group.appendChild(ind); scrollBottom(); return ind;
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
// FIX 2: ComfyUI workflow passthrough
// User pastes their own API-format workflow JSON.
// We find all CLIPTextEncode nodes and inject the prompt.
// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
async function handleImageGen(prompt){
  isGenerating=true; document.getElementById('sendBtn').disabled=true;
  addUserBubbles([prompt]);
  const gg=document.createElement('div'); gg.className='bubble-group ai';
  const gi=document.createElement('div'); gi.className='gen-indicator';
  gi.innerHTML='<div class="gen-spinner"></div><span>Generating...</span>';
  gg.appendChild(gi); document.getElementById('messages').appendChild(gg); scrollBottom();
  try{
    const url=await runComfyWorkflow(cfg('comfyUrl'), prompt);
    gg.remove(); addImageBubble(url,prompt);
  } catch(err){
    gg.remove();
    await renderAIBubbles(`ComfyUI error: ${err.message||'unreachable at '+cfg('comfyUrl')}`);
  } finally { isGenerating=false; document.getElementById('sendBtn').disabled=false; }
}

function buildWorkflow(prompt){
  // Try user-supplied workflow first
  const raw = cfg('comfyWorkflow');
  if(raw){
    let wf;
    try { wf = JSON.parse(raw); } catch { throw new Error('Your workflow JSON is invalid. Check the settings panel.'); }
    // Inject prompt into every CLIPTextEncode node that looks like a positive prompt
    // (heuristic: skip nodes whose existing text contains negative keywords)
    const negKeywords = /ugly|blurry|watermark|low.?quality|bad|deformed/i;
    for(const key in wf){
      const node = wf[key];
      if(node.class_type==='CLIPTextEncode' && node.inputs?.text !== undefined){
        if(!negKeywords.test(node.inputs.text)) node.inputs.text = prompt;
      }
    }
    return wf;
  }
  // Fallback: default SD1.5 workflow
  const ckpt = cfg('comfyModel') || 'v1-5-pruned-emaonly.ckpt';
  return {
    "3":{inputs:{seed:Math.floor(Math.random()*1e9),steps:20,cfg:7,sampler_name:"euler",scheduler:"normal",denoise:1,model:["4",0],positive:["6",0],negative:["7",0],latent_image:["5",0]},class_type:"KSampler"},
    "4":{inputs:{ckpt_name:ckpt},class_type:"CheckpointLoaderSimple"},
    "5":{inputs:{width:512,height:512,batch_size:1},class_type:"EmptyLatentImage"},
    "6":{inputs:{text:prompt,clip:["4",1]},class_type:"CLIPTextEncode"},
    "7":{inputs:{text:"ugly, blurry, watermark, low quality",clip:["4",1]},class_type:"CLIPTextEncode"},
    "8":{inputs:{samples:["3",0],vae:["4",2]},class_type:"VAEDecode"},
    "9":{inputs:{filename_prefix:"studio",images:["8",0]},class_type:"SaveImage"}
  };
}

async function runComfyWorkflow(base, prompt){
  const wf = buildWorkflow(prompt);
  const qr = await fetch(`${base}/prompt`,{ method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({prompt:wf}) });
  if(!qr.ok) throw new Error(`Queue failed (${qr.status}) - is ComfyUI running?`);
  const {prompt_id}=await qr.json();
  for(let i=0;i<120;i++){
    await sleep(500);
    const hist=await(await fetch(`${base}/history/${prompt_id}`)).json();
    if(hist[prompt_id]?.outputs){
      for(const n in hist[prompt_id].outputs){
        const imgs=hist[prompt_id].outputs[n].images;
        if(imgs?.length){ const img=imgs[0]; return `${base}/view?filename=${img.filename}&subfolder=${img.subfolder||''}&type=${img.type||'output'}`; }
      }
    }
  }
  throw new Error('Timed out waiting for image after 60s');
}

function addImageBubble(src,caption){
  const g=document.createElement('div'); g.className='bubble-group ai';
  const w=document.createElement('div'); w.className='img-bubble';
  const img=document.createElement('img'); img.src=src; img.alt=caption;
  img.addEventListener('click',()=>window.open(src,'_blank'));
  const cap=document.createElement('div'); cap.className='img-caption';
  cap.innerHTML=`<span class="img-label">ComfyUI</span>${caption.slice(0,55)}${caption.length>55?'...':''}`;
  w.appendChild(img); w.appendChild(cap); g.appendChild(w);
  document.getElementById('messages').appendChild(g); scrollBottom();
}

// Ã¢â€â‚¬Ã¢â€â‚¬ TTS Ã¢â€â‚¬Ã¢â€â‚¬
async function handleTTS(text,btn){
  if(currentAudio){ currentAudio.pause(); currentAudio=null; if(activeTtsBtn) activeTtsBtn.classList.remove('playing'); if(activeTtsBtn===btn){ activeTtsBtn=null; return; } }
  const engine=cfg('ttsEngine');
  if(engine==='browser'){ browserTTS(text,btn); return; }
  btn.classList.add('playing'); activeTtsBtn=btn;
  try{
    const base=cfg('ttsUrl'),voice=cfg('ttsVoice'); let url;
    if(engine==='kokoro') url=`${base}/tts?text=${encodeURIComponent(text)}&voice=${encodeURIComponent(voice)}&speed=1.0`;
    else if(engine==='coqui') url=`${base}/api/tts?text=${encodeURIComponent(text)}&speaker_id=0&style_wav=`;
    else if(engine==='piper') url=`${base}/synthesize?text=${encodeURIComponent(text)}`;
    const res=await fetch(url); if(!res.ok) throw new Error();
    currentAudio=new Audio(URL.createObjectURL(await res.blob()));
    currentAudio.addEventListener('ended',()=>{ btn.classList.remove('playing'); activeTtsBtn=null; currentAudio=null; });
    await currentAudio.play();
  } catch{ btn.classList.remove('playing'); activeTtsBtn=null; showToast('TTS unavailable - using browser'); browserTTS(text,btn); }
}
function browserTTS(text,btn){
  if(!('speechSynthesis' in window)){ showToast('TTS not supported'); return; }
  window.speechSynthesis.cancel();
  const utt=new SpeechSynthesisUtterance(text);
  btn.classList.add('playing'); activeTtsBtn=btn;
  utt.onend=()=>{ btn.classList.remove('playing'); activeTtsBtn=null; };
  window.speechSynthesis.speak(utt);
}

// Ã¢â€â‚¬Ã¢â€â‚¬ FILE ATTACH Ã¢â€â‚¬Ã¢â€â‚¬
let pendingImages=[];
function handleFileSelect(event){
  const files=Array.from(event.target.files); event.target.value='';
  files.forEach(file=>{
    if(!file.type.startsWith('image/')) return;
    const reader=new FileReader();
    reader.onload=e=>{
      const dataUrl=e.target.result, base64=dataUrl.split(',')[1];
      const id=Date.now()+Math.random();
      pendingImages.push({ id, dataUrl, base64, mimeType:file.type });
      renderImagePreviews();
    };
    reader.readAsDataURL(file);
  });
}
function renderImagePreviews(){
  const row=document.getElementById('imagePreviewRow');
  if(!pendingImages.length){ row.style.display='none'; row.innerHTML=''; return; }
  row.style.display='flex';
  row.innerHTML=pendingImages.map(img=>`<div class="image-preview-wrap"><img src="${img.dataUrl}"/><button class="image-preview-remove" onclick="removeImage('${img.id}')">x</button></div>`).join('');
}
function removeImage(id){ pendingImages=pendingImages.filter(img=>img.id!=id); renderImagePreviews(); }

// Ã¢â€â‚¬Ã¢â€â‚¬ OFFLINE Ã¢â€â‚¬Ã¢â€â‚¬
function setStatus(state){
  const label=document.getElementById('connLabel');
  const wrap=document.getElementById('sendWrap');
  const sendBtn=document.getElementById('sendBtn');
  if(state==='online'){ label.textContent='Connected'; wrap.classList.remove('unavailable'); sendBtn.disabled=false; }
  else if(state==='offline'){ label.textContent='Offline'; wrap.classList.add('unavailable'); sendBtn.disabled=true; }
  else { label.textContent='...'; }
}
async function checkConnection(){
  setStatus('checking');
  try{ const r=await fetch(`${cfg('llmUrl')}/models`,{signal:AbortSignal.timeout(4000)}); setStatus(r.ok?'online':'offline'); }
  catch{ setStatus('offline'); }
}

// Ã¢â€â‚¬Ã¢â€â‚¬ INIT Ã¢â€â‚¬Ã¢â€â‚¬
initSettings();
applyTheme(themeMode);
syncSidebarState();
syncMobileComposerMenu();
autoResize(document.getElementById('inputBox'));
updateComposerLayout();
loadSessionsFromDB();
checkConnection();
setInterval(checkConnection,30000);
