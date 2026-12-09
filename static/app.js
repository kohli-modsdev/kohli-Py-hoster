/* ᴋᴏʜʟɪ ᴍᴏᴅꜱ VPS Panel — Frontend Logic */
const tg = window.Telegram?.WebApp || null;
if (tg) { tg.expand(); tg.ready(); tg.setHeaderColor('#060815'); tg.setBackgroundColor('#060815'); }
const API = (p) => '/api/' + p;
const STATE = { uid: null, name: null, isOwner: false, token: null, view: 'overview' };
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const el = (t, c, h) => { const e=document.createElement(t); if(c)e.className=c; if(h!=null)e.innerHTML=h; return e; };

function toast(msg, type='') {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show ' + type;
  clearTimeout(t._timer); t._timer = setTimeout(() => t.classList.remove('show'), 2800);
}

async function api(path, opts={}) {
  const headers = { ...(opts.headers||{}) };
  if (!(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (STATE.token) headers['X-Session-Token'] = STATE.token;
  const body = opts.body instanceof FormData ? opts.body : opts.body ? JSON.stringify(opts.body) : undefined;
  const r = await fetch(API(path), { ...opts, headers, body });
  let data; try { data = await r.json(); } catch { data = { ok:false, error:'invalid response' }; }
  if (!r.ok && !data.error) data.error = `HTTP ${r.status}`;
  return data;
}

function modal({ title, body, okText='OK', cancelText='Cancel', onOk, onCancel, hideCancel=false }) {
  $('#modal-title').textContent = title;
  const bd = $('#modal-body'); bd.innerHTML = '';
  if (typeof body === 'string') bd.innerHTML = body;
  else if (body) bd.appendChild(body);
  $('#modal-ok').textContent = okText;
  $('#modal-cancel').textContent = cancelText;
  $('#modal-cancel').classList.toggle('hidden', hideCancel);
  $('#modal').classList.remove('hidden');
  const ok = $('#modal-ok'), cn = $('#modal-cancel');
  const close = () => $('#modal').classList.add('hidden');
  const okH = () => { close(); ok.onclick=null; cn.onclick=null; onOk && onOk(); };
  const cnH = () => { close(); ok.onclick=null; cn.onclick=null; onCancel && onCancel(); };
  ok.onclick = okH; cn.onclick = cnH;
}

async function initApp() {
  const params = new URLSearchParams(location.search);
  let uid = params.get('uid');
  let name = null;
  let initData = tg?.initData || '';
  if (initData) {
    const res = await api('init', { method:'POST', body: { initData, uid } });
    if (res.ok) { uid = res.uid; name = res.name; STATE.isOwner = res.owner; }
  } else if (uid) {
    const res = await api('init', { method:'POST', body: { uid } });
    if (res.ok) { uid = res.uid; name = res.name; STATE.isOwner = res.owner; }
  }
  if (!uid) { toast('Could not detect Telegram user. Open via bot /start button.', 'error'); return; }
  STATE.uid = parseInt(uid);
  STATE.name = name || `User ${uid}`;
  $('#login-uid').textContent = uid;
  $('#header-username').textContent = STATE.name;
  if (STATE.isOwner) $$('.nav-admin').forEach(n => n.classList.remove('hidden'));
  const saved = sessionStorage.getItem('kohli_session');
  if (saved) {
    const parsed = JSON.parse(saved);
    if (parsed.uid === STATE.uid && parsed.token) { STATE.token = parsed.token; enterApp(); return; }
  }
}

$('#btn-send-otp').addEventListener('click', async () => {
  if (!STATE.uid) return toast('User not detected', 'error');
  const btn = $('#btn-send-otp');
  btn.disabled = true;
  btn.querySelector('span:last-child').textContent = 'SENDING...';
  const res = await api('send-otp', { method:'POST', body: { uid: STATE.uid } });
  btn.disabled = false;
  btn.querySelector('span:last-child').textContent = 'SEND LOGIN OTP';
  if (res.ok) {
    toast('OTP sent to your Telegram', 'success');
    $('#otp-section').classList.remove('hidden');
    const first = $('.otp-cell');
    if (first) first.focus();
    startScanLog();
  } else { toast(res.error || 'Failed to send OTP', 'error'); }
});

$$('.otp-cell').forEach((cell, i, arr) => {
  cell.addEventListener('input', () => {
    cell.value = cell.value.replace(/\D/g, '');
    if (cell.value && i < arr.length-1) arr[i+1].focus();
    if (arr.every(c => c.value)) setTimeout(verifyOtp, 200);
  });
  cell.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !cell.value && i > 0) arr[i-1].focus();
  });
  cell.addEventListener('paste', (e) => {
    e.preventDefault();
    const txt = (e.clipboardData.getData('text') || '').replace(/\D/g,'').slice(0,6);
    [...txt].forEach((d, j) => { if (arr[j]) arr[j].value = d; });
    if (txt.length === 6) setTimeout(verifyOtp, 200);
  });
});

$('#btn-verify-otp').addEventListener('click', verifyOtp);

async function verifyOtp() {
  const otp = $$('.otp-cell').map(c => c.value).join('');
  if (otp.length !== 6) return toast('Enter 6 digits', 'error');
  const res = await api('verify-otp', { method:'POST', body: { uid: STATE.uid, otp } });
  if (res.ok) {
    STATE.token = res.token;
    sessionStorage.setItem('kohli_session', JSON.stringify({ uid: STATE.uid, token: STATE.token }));
    toast('Login successful', 'success');
    enterApp();
  } else {
    toast(res.error || 'Invalid OTP', 'error');
    $$('.otp-cell').forEach(c => c.value='');
    $('.otp-cell').focus();
  }
}

function enterApp() {
  $('#login-screen').classList.remove('active');
  $('#app-screen').classList.add('active');
  loadOverview(); loadProfile();
}

function logout() { STATE.token = null; sessionStorage.removeItem('kohli_session'); location.reload(); }
$('#btn-logout').addEventListener('click', logout);

$$('.nav-item').forEach(n => { n.addEventListener('click', () => switchView(n.dataset.view)); });
$$('.quick-card').forEach(q => { q.addEventListener('click', () => switchView(q.dataset.view)); });

function switchView(view) {
  STATE.view = view;
  $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === view));
  $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
  if (view === 'overview') loadOverview();
  if (view === 'files') loadFiles();
  if (view === 'profile') loadProfile();
  if (view === 'plans') loadPlans();
  if (view === 'admin') loadAdmin();
}

async function loadOverview() {
  const [prof, stats] = await Promise.all([api('profile'), STATE.isOwner ? api('admin/stats') : null]);
  if (prof.ok) { $('#stat-files').textContent = prof.files_count; $('#stat-limit').textContent = prof.limit; }
  if (stats && stats.ok) { $('#stat-users').textContent = stats.users; $('#stat-running').textContent = stats.running; }
  else {
    const files = await api('files');
    if (files.ok) { $('#stat-running').textContent = files.files.filter(f => f.running).length; $('#stat-users').textContent = '—'; }
  }
}

function startScanLog() {
  const box = $('#scanner-log');
  if (!box) return;
  const lines = ['› requesting otp from bot...', '› telegram handshake verified', '› otp dispatched to user_id ' + STATE.uid, '› awaiting verification...', '› session will be encrypted on success'];
  let i = 0;
  const iv = setInterval(() => {
    if (i >= lines.length) { clearInterval(iv); return; }
    const l = el('div', 'scan-line', lines[i]);
    box.appendChild(l); box.scrollTop = box.scrollHeight; i++;
  }, 600);
}

async function loadFiles() {
  const res = await api('files');
  const box = $('#files-list');
  box.innerHTML = '';
  if (!res.ok || !res.files.length) {
    box.innerHTML = '<div class="empty-state glass"><div class="empty-ico">▣</div><p>No files uploaded yet</p><small>Go to Upload section to host your first bot</small></div>';
    return;
  }
  res.files.forEach(f => box.appendChild(fileCard(f, STATE.uid)));
}

function fileCard(f, owner) {
  const card = el('div', 'file-card');
  const ico = el('div', 'file-ico' + (f.type === 'js' ? ' js' : ''), f.type === 'py' ? '🐍' : '⚡');
  const info = el('div', 'file-info');
  info.innerHTML = `<div class="file-name">${esc(f.name)}</div><div class="file-meta"><span class="file-type">${f.type}</span><span class="file-status ${f.running?'running':'stopped'}">${f.running?'● Running':'● Stopped'}</span></div>`;
  const acts = el('div', 'file-actions');
  const mk = (cls, title, cb) => { const b = el('button', 'fab ' + cls, title); b.title = title; b.onclick = cb; return b; };
  if (!f.running) acts.appendChild(mk('fab-start', '▶', () => fileAction('start', f, owner)));
  else acts.appendChild(mk('fab-stop', '⏹', () => fileAction('stop', f, owner)));
  acts.appendChild(mk('fab-restart', '↻', () => fileAction('restart', f, owner)));
  acts.appendChild(mk('fab-logs', '📜', () => fileAction('logs', f, owner)));
  acts.appendChild(mk('fab-del', '🗑', () => confirmDelete(f, owner)));
  card.appendChild(ico); card.appendChild(info); card.appendChild(acts);
  return card;
}

async function fileAction(action, f, owner) {
  if (action === 'logs') {
    const res = await api('file/logs', { method:'POST', body: { file: f.name, owner } });
    const logBody = el('div');
    logBody.innerHTML = `<div class="log-viewer">${esc(res.logs || 'No logs yet')}</div>`;
    modal({ title: `Logs — ${f.name}`, body: logBody, okText:'Close', hideCancel:true });
    return;
  }
  toast(`${action}ing ${f.name}...`);
  const res = await api(`file/${action}`, { method:'POST', body: { file: f.name, owner } });
  if (res.ok) toast(`${action} done`, 'success');
  else toast(res.error || `${action} failed`, 'error');
  loadFiles();
}

function confirmDelete(f, owner) {
  modal({
    title: 'Delete file?',
    body: `<p>Delete <b style="color:var(--cyan)">${esc(f.name)}</b>?</p>`,
    okText: 'DELETE', onOk: async () => {
      const res = await api('file/delete', { method:'POST', body: { file: f.name, owner } });
      if (res.ok) { toast('Deleted', 'success'); loadFiles(); }
      else toast(res.error || 'Failed', 'error');
    }
  });
}

const uz = $('#upload-zone'), ui = $('#upload-input');
uz.addEventListener('click', () => ui.click());
uz.addEventListener('dragover', e => { e.preventDefault(); uz.classList.add('drag'); });
uz.addEventListener('dragleave', () => uz.classList.remove('drag'));
uz.addEventListener('drop', e => { e.preventDefault(); uz.classList.remove('drag'); if (e.dataTransfer.files.length) uploadFile(e.dataTransfer.files[0]); });
ui.addEventListener('change', () => { if (ui.files.length) uploadFile(ui.files[0]); });

async function uploadFile(file) {
  const prog = $('#upload-progress');
  const fill = prog.querySelector('.progress-fill');
  const st = $('#upload-status');
  prog.classList.remove('hidden'); st.textContent = 'Uploading...'; fill.style.width = '30%';
  const fd = new FormData(); fd.append('file', file);
  fill.style.width = '60%'; st.textContent = 'Installing modules & starting...';
  const res = await api('upload', { method:'POST', body: fd });
  fill.style.width = '100%';
  if (res.ok) {
    st.textContent = 'Done!';
    toast(`Uploaded ${res.file || file.name}`, 'success');
    setTimeout(() => { prog.classList.add('hidden'); fill.style.width='0'; switchView('files'); }, 1200);
  } else {
    st.textContent = 'Failed';
    toast(res.error || 'Upload failed', 'error');
    setTimeout(() => { prog.classList.add('hidden'); fill.style.width='0'; }, 2000);
  }
}

async function loadProfile() {
  const res = await api('profile');
  if (!res.ok) return;
  $('#profile-name').textContent = res.name || `User ${res.uid}`;
  $('#profile-uid').textContent = 'ID: ' + res.uid;
  $('#profile-avatar').textContent = (res.name || 'U').charAt(0).toUpperCase();
  $('#profile-status').textContent = res.status;
  $('#ps-files').textContent = res.files_count;
  $('#ps-limit').textContent = res.limit;
  $('#ps-status').textContent = res.active ? 'Active' : 'Expired';
}

async function loadPlans() {
  const res = await api('plans');
  if (!res.ok) return;
  const box = $('#plans-list'); box.innerHTML = '';
  res.plans.forEach(p => {
    const c = el('div', 'plan-card');
    c.innerHTML = `<div class="plan-info"><h3>${p.label}</h3><p>Premium hosting · ${p.days} days validity</p></div><div class="plan-price">₹${p.amount}</div>`;
    c.onclick = () => payPlan(p, res.upi);
    box.appendChild(c);
  });
  $('#upi-id-display').textContent = res.upi;
}

function payPlan(p, upi) {
  const upiUrl = `upi://pay?pa=${upi}&pn=KohliMods&am=${p.amount}&cu=INR`;
  const body = `<p><b>Plan:</b> ${p.label}</p><p style="margin-top:8px"><b>Amount:</b> ₹${p.amount}</p><p style="margin-top:8px"><b>UPI ID:</b> <code style="color:var(--cyan)">${upi}</code></p><p style="margin-top:12px;font-size:12px;color:var(--text-dim)">After payment, send screenshot to admin via Telegram. Admin will verify and activate your plan.</p>`;
  modal({ title: 'Complete Payment', body, okText: 'OPEN UPI', cancelText: 'Close',
    onOk: () => { if (tg && tg.openLink) tg.openLink(upiUrl); else window.open(upiUrl, '_blank'); } });
}

$('#btn-copy-upi')?.addEventListener('click', () => {
  const upi = $('#upi-id-display').textContent;
  navigator.clipboard?.writeText(upi).then(() => toast('UPI ID copied', 'success'));
});

$('#btn-contact-admin')?.addEventListener('click', () => {
  if (tg && tg.openTelegramLink) tg.openTelegramLink('https://t.me/xxLEGEND_KOHLI');
  else window.open('https://t.me/xxLEGEND_KOHLI', '_blank');
});

async function loadAdmin() {
  if (!STATE.isOwner) return;
  const [stats, fbs, users, files] = await Promise.all([
    api('admin/stats'), api('admin/firebase/list'), api('admin/users'), api('admin/all-files')
  ]);
  if (stats.ok) {
    $('#admin-stat-users').textContent = stats.users;
    $('#admin-stat-running').textContent = stats.running;
    $('#admin-stat-files').textContent = stats.files;
    $('#admin-stat-fb').textContent = stats.firebases;
    $('#lock-lbl').textContent = stats.locked ? 'Unlock' : 'Lock';
  }
  renderFirebases(fbs.ok ? fbs.firebases : []);
  renderAdminUsers(users.ok ? users.users : []);
  renderAdminFiles(files.ok ? files.files : []);
}

function renderFirebases(list) {
  const box = $('#fb-list');
  $('#fb-count').textContent = `${list.length} config${list.length!==1?'s':''}`;
  box.innerHTML = '';
  if (!list.length) { box.innerHTML = '<div class="fb-empty">No firebase configs yet</div>'; return; }
  list.forEach(f => {
    const item = el('div', 'fb-item');
    item.innerHTML = `<div class="fb-item-info"><div class="fb-item-name">${esc(f.name)}</div><div class="fb-item-meta">${f.id} · ${f.added_at?.slice(0,19)}</div></div>`;
    const view = el('button', 'fab fab-logs', '👁'); view.title='View'; view.onclick = () => {
      modal({ title: f.name, body: `<div class="log-viewer">${esc(f.config)}</div>`, okText:'Close', hideCancel:true });
    };
    const del = el('button', 'fab fab-del', '🗑'); del.title='Delete'; del.onclick = async () => {
      const r = await api('admin/firebase/remove', { method:'POST', body: { id: f.id } });
      if (r.ok) { toast('Removed', 'success'); loadAdmin(); }
      else toast(r.error || 'Failed', 'error');
    };
    item.appendChild(view); item.appendChild(del);
    box.appendChild(item);
  });
}

function renderAdminUsers(users) {
  const box = $('#admin-users-list'); box.innerHTML = '';
  if (!users.length) { box.innerHTML = '<div class="fb-empty">No users</div>'; return; }
  users.forEach(u => {
    const r = el('div', 'admin-row');
    const active = !/expired/i.test(u.status);
    r.innerHTML = `<span class="admin-row-id">${u.uid}</span><span class="admin-row-st ${active?'active':'expired'}">${u.status}</span>`;
    box.appendChild(r);
  });
}

function renderAdminFiles(files) {
  const box = $('#admin-files-list'); box.innerHTML = '';
  if (!files.length) { box.innerHTML = '<div class="fb-empty">No files</div>'; return; }
  files.forEach(f => {
    const r = el('div', 'admin-row');
    r.innerHTML = `<span class="admin-row-id">${esc(f.name)} <span style="color:var(--text-mute)">· ${f.owner}</span></span><span class="admin-row-st ${f.running?'active':'expired'}">${f.running?'Running':'Stopped'}</span>`;
    box.appendChild(r);
  });
}

$('#admin-run-all')?.addEventListener('click', async () => {
  toast('Starting all scripts...');
  const r = await api('admin/run-all', { method:'POST' });
  toast(r.ok ? `Started ${r.started} scripts` : (r.error||'Failed'), r.ok?'success':'error');
  loadAdmin();
});

$('#admin-lock')?.addEventListener('click', async () => {
  const r = await api('admin/lock', { method:'POST' });
  if (r.ok) { $('#lock-lbl').textContent = r.locked ? 'Unlock' : 'Lock'; toast(r.locked ? 'Panel locked' : 'Panel unlocked', 'success'); }
});

$('#admin-broadcast')?.addEventListener('click', () => {
  const ta = el('textarea'); ta.placeholder = 'Enter broadcast message (HTML supported)...';
  modal({ title: 'Broadcast Message', body: ta, okText: 'SEND', cancelText: 'Cancel',
    onOk: async () => {
      const msg = ta.value.trim();
      if (!msg) return toast('Empty message', 'error');
      const r = await api('admin/broadcast', { method:'POST', body: { message: msg } });
      toast(r.ok ? `Sent to ${r.sent}/${r.total}` : (r.error||'Failed'), r.ok?'success':'error');
    }
  });
});

$('#admin-refresh')?.addEventListener('click', () => { toast('Refreshing...'); loadAdmin(); });

$('#fb-bulk-add')?.addEventListener('click', async () => {
  const raw = $('#fb-bulk-input').value.trim();
  if (!raw) return toast('Paste configs first', 'error');
  const items = [];
  raw.split('\n').forEach(line => {
    line = line.trim();
    if (!line) return;
    const idx = line.indexOf('|');
    if (idx > 0) items.push({ name: line.slice(0, idx).trim(), config: line.slice(idx+1).trim() });
    else items.push({ name: '', config: line });
  });
  if (!items.length) return toast('No valid configs', 'error');
  const r = await api('admin/firebase/bulk-add', { method:'POST', body: { items } });
  if (r.ok) { toast(`Added ${r.added} configs`, 'success'); $('#fb-bulk-input').value = ''; loadAdmin(); }
  else toast(r.error || 'Failed', 'error');
});

$('#fb-remove-all')?.addEventListener('click', () => {
  modal({
    title: 'Remove ALL firebases?',
    body: '<p>This will delete <b style="color:var(--red)">all</b> firebase configurations. This cannot be undone.</p>',
    okText: 'REMOVE ALL', cancelText: 'Cancel',
    onOk: async () => {
      const r = await api('admin/firebase/remove-all', { method:'POST' });
      if (r.ok) { toast(`Removed ${r.removed} configs`, 'success'); loadAdmin(); }
      else toast(r.error || 'Failed', 'error');
    }
  });
});

$('#fb-add-single')?.addEventListener('click', async () => {
  const name = $('#fb-name').value.trim();
  const cfg = $('#fb-config').value.trim();
  if (!cfg) return toast('Config required', 'error');
  const r = await api('admin/firebase/add', { method:'POST', body: { name, config: cfg } });
  if (r.ok) { toast('Added', 'success'); $('#fb-name').value = ''; $('#fb-config').value = ''; loadAdmin(); }
  else toast(r.error || 'Failed', 'error');
});

function esc(s) {
  if (s == null) return '';
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

setInterval(() => {
  if (STATE.view === 'files') loadFiles();
  if (STATE.view === 'admin') loadAdmin();
  if (STATE.view === 'overview') loadOverview();
}, 20000);

initApp();
