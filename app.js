// ════════════════════════════════════════════════
//   MediaHub — app.js
//   All logic: data, rendering, admin, upload
// ════════════════════════════════════════════════

const STORAGE_KEY = 'mediahub_items';   // localStorage key for content
const PASS_KEY    = 'mediahub_pass';    // localStorage key for password
const SESSION_KEY = 'mediahub_auth';    // sessionStorage key for login state
const DEFAULT_PASS = 'host1234';        // ← change this to your own password

// ── DATA HELPERS ────────────────────────────────

function getItems() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}

function saveItems(arr) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
}

function getPass() {
  return localStorage.getItem(PASS_KEY) || DEFAULT_PASS;
}

function isAuthed() {
  return sessionStorage.getItem(SESSION_KEY) === '1';
}

// ── FILTER STATE ────────────────────────────────

let activeFilter = 'all';

function setFilter(f, el) {
  activeFilter = f;
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  renderGrid();
}

// ── RENDER GRID ─────────────────────────────────

function renderGrid() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  let items = getItems().slice().reverse(); // newest first

  if (activeFilter !== 'all') {
    items = items.filter(i => i.type === activeFilter);
  }
  if (q) {
    items = items.filter(i =>
      i.title.toLowerCase().includes(q) ||
      (i.desc && i.desc.toLowerCase().includes(q))
    );
  }

  const grid = document.getElementById('grid');

  if (!items.length) {
    grid.innerHTML = `
      <div class="empty">
        <div class="empty-icon">🔍</div>
        <h3>${q ? 'No results found' : 'No content yet'}</h3>
        <p>${q ? 'Try different keywords.' : 'The host has not uploaded anything yet.'}</p>
      </div>`;
    return;
  }

  grid.innerHTML = items.map(item => `
    <div class="card" onclick="openItem('${item.id}')">
      ${buildThumb(item, 'card-thumb')}
      <div class="card-body">
        <span class="card-tag ${item.type}">${item.type}</span>
        <div class="card-title">${esc(item.title)}</div>
        ${item.desc ? `<div class="card-desc">${esc(item.desc)}</div>` : ''}
        <div class="card-date">${fmtDate(item.date)}</div>
      </div>
    </div>
  `).join('');
}

function buildThumb(item, cls) {
  if (item.type === 'video' && item.dataUrl)
    return `<video class="${cls}" src="${item.dataUrl}" preload="metadata"></video>`;
  if (item.type === 'photo' && item.dataUrl)
    return `<img class="${cls}" src="${item.dataUrl}" alt="${esc(item.title)}" />`;
  if (item.type === 'post')
    return `<div class="card-thumb-placeholder">📝</div>`;
  return `<div class="card-thumb-placeholder">▶</div>`;
}

// ── VIEW ITEM MODAL ──────────────────────────────

function openItem(id) {
  const item = getItems().find(i => i.id === id);
  if (!item) return;

  let mediaHtml = '';
  if (item.type === 'video' && item.dataUrl)
    mediaHtml = `<video class="modal-media" controls src="${item.dataUrl}"></video>`;
  else if (item.type === 'photo' && item.dataUrl)
    mediaHtml = `<img class="modal-media" src="${item.dataUrl}" alt="${esc(item.title)}" />`;

  document.getElementById('modalContent').innerHTML = `
    <div class="modal-tag"><span class="card-tag ${item.type}">${item.type}</span></div>
    <div class="modal-title">${esc(item.title)}</div>
    <div class="modal-date">${fmtDate(item.date)}</div>
    ${mediaHtml}
    ${item.desc ? `<div class="modal-body">${esc(item.desc)}</div>` : ''}
  `;
  openModal('viewModal');
}

// ── ADMIN PANEL ──────────────────────────────────

function openAdmin() {
  if (isAuthed()) showAdminPanel();
  else showLoginForm();
  openModal('adminModal');
}

function showLoginForm() {
  document.getElementById('adminContent').innerHTML = `
    <div class="pw-box">
      <h2>Host Login</h2>
      <p>Enter your password to access the upload panel.</p>
      <div class="form-group">
        <input type="password" id="pwInput" placeholder="Password"
               onkeydown="if(event.key==='Enter') doLogin()" />
      </div>
      <button class="btn-primary" onclick="doLogin()">Sign In</button>
      <div class="pw-error" id="pwErr"></div>
    </div>`;
}

function doLogin() {
  const val = document.getElementById('pwInput').value;
  if (val === getPass()) {
    sessionStorage.setItem(SESSION_KEY, '1');
    showAdminPanel();
  } else {
    document.getElementById('pwErr').textContent = 'Incorrect password. Try again.';
  }
}

let adminView = 'upload';

function showAdminPanel() {
  renderAdminShell();
  renderAdminBody();
}

function renderAdminShell() {
  const count = getItems().length;
  document.getElementById('adminContent').innerHTML = `
    <div class="panel-title">Host Panel</div>
    <div class="admin-tabs">
      <button class="admin-tab ${adminView==='upload' ?'active':''}" onclick="switchAdmin('upload')">Upload</button>
      <button class="admin-tab ${adminView==='manage' ?'active':''}" onclick="switchAdmin('manage')">Manage (${count})</button>
      <button class="admin-tab ${adminView==='settings'?'active':''}" onclick="switchAdmin('settings')">Settings</button>
    </div>
    <div id="adminBody"></div>
  `;
}

function switchAdmin(v) {
  adminView = v;
  renderAdminShell();
  renderAdminBody();
}

function renderAdminBody() {
  const el = document.getElementById('adminBody');

  // ── UPLOAD TAB ──
  if (adminView === 'upload') {
    el.innerHTML = `
      <div class="form-group">
        <label>Content Type</label>
        <select id="uType" onchange="toggleFileField()">
          <option value="video">Video</option>
          <option value="photo">Photo</option>
          <option value="post">Post (text only)</option>
        </select>
      </div>
      <div class="form-group">
        <label>Title *</label>
        <input type="text" id="uTitle" placeholder="Enter a title…" />
      </div>
      <div class="form-group">
        <label>Description / Caption</label>
        <textarea id="uDesc" placeholder="Optional description or full post text…"></textarea>
      </div>
      <div class="form-group" id="fileField">
        <label>File</label>
        <div class="file-drop" id="fileDrop"
             onclick="document.getElementById('uFile').click()"
             ondragover="event.preventDefault(); this.classList.add('drag')"
             ondragleave="this.classList.remove('drag')"
             ondrop="handleDrop(event)">
          <input type="file" id="uFile" accept="video/*,image/*"
                 onchange="showFileName(this)" />
          <div>Click to browse or drag &amp; drop</div>
          <div class="file-name" id="uFileName"></div>
        </div>
      </div>
      <button class="btn-primary" onclick="doUpload()">Publish</button>
    `;

  // ── MANAGE TAB ──
  } else if (adminView === 'manage') {
    const items = getItems().slice().reverse();
    if (!items.length) {
      el.innerHTML = `<p style="color:var(--muted);text-align:center;padding:2rem 0">Nothing uploaded yet.</p>`;
      return;
    }
    el.innerHTML = items.map(item => `
      <div class="manage-item">
        <div class="manage-thumb">
          ${item.dataUrl && item.type === 'photo'
            ? `<img src="${item.dataUrl}" alt="" />`
            : (item.type === 'video' ? '▶' : '📝')}
        </div>
        <div class="manage-info">
          <div class="manage-name">${esc(item.title)}</div>
          <div class="manage-type">${item.type} · ${fmtDate(item.date)}</div>
        </div>
        <button class="btn-del" onclick="deleteItem('${item.id}')">Delete</button>
      </div>
    `).join('');

  // ── SETTINGS TAB ──
  } else {
    el.innerHTML = `
      <div class="form-group">
        <label>New Password</label>
        <input type="password" id="newPw1" placeholder="Enter new password" />
      </div>
      <div class="form-group">
        <label>Confirm Password</label>
        <input type="password" id="newPw2" placeholder="Confirm new password" />
      </div>
      <button class="btn-primary" onclick="changePass()">Update Password</button>
      <div style="margin-top:2rem; padding-top:1.5rem; border-top:1px solid var(--border)">
        <button class="btn-del"
          style="width:100%; padding:10px; font-size:0.9rem; border-radius:8px"
          onclick="doLogout()">Sign Out</button>
      </div>
    `;
  }
}

// ── UPLOAD HELPERS ───────────────────────────────

function toggleFileField() {
  const t = document.getElementById('uType').value;
  document.getElementById('fileField').style.display = (t === 'post') ? 'none' : 'block';
}

function showFileName(input) {
  document.getElementById('uFileName').textContent =
    input.files[0] ? input.files[0].name : '';
}

function handleDrop(e) {
  e.preventDefault();
  document.getElementById('fileDrop').classList.remove('drag');
  const files = e.dataTransfer.files;
  if (files.length) {
    document.getElementById('uFile').files = files;
    document.getElementById('uFileName').textContent = files[0].name;
  }
}

function doUpload() {
  const type  = document.getElementById('uType').value;
  const title = document.getElementById('uTitle').value.trim();
  const desc  = document.getElementById('uDesc').value.trim();
  const file  = (type !== 'post') ? document.getElementById('uFile').files[0] : null;

  if (!title)                    { showToast('Please enter a title.'); return; }
  if (type !== 'post' && !file)  { showToast('Please select a file.'); return; }

  const commit = (dataUrl) => {
    const items = getItems();
    items.push({
      id: uid(), type, title, desc,
      dataUrl: dataUrl || null,
      date: Date.now()
    });
    saveItems(items);
    showToast('Published successfully!');
    // reset form fields
    document.getElementById('uTitle').value = '';
    document.getElementById('uDesc').value  = '';
    const fn = document.getElementById('uFileName');
    if (fn) fn.textContent = '';
    renderGrid();
    renderAdminShell();
    renderAdminBody();
  };

  if (file) {
    const reader = new FileReader();
    reader.onload = e => commit(e.target.result);
    reader.readAsDataURL(file);
  } else {
    commit(null);
  }
}

// ── DELETE ───────────────────────────────────────

function deleteItem(id) {
  if (!confirm('Are you sure you want to delete this item?')) return;
  saveItems(getItems().filter(i => i.id !== id));
  renderGrid();
  renderAdminShell();
  renderAdminBody();
  showToast('Item deleted.');
}

// ── CHANGE PASSWORD ──────────────────────────────

function changePass() {
  const p1 = document.getElementById('newPw1').value;
  const p2 = document.getElementById('newPw2').value;
  if (!p1)      { showToast('Enter a new password.'); return; }
  if (p1 !== p2){ showToast('Passwords do not match.'); return; }
  localStorage.setItem(PASS_KEY, p1);
  showToast('Password updated successfully!');
  document.getElementById('newPw1').value = '';
  document.getElementById('newPw2').value = '';
}

// ── LOGOUT ───────────────────────────────────────

function doLogout() {
  sessionStorage.removeItem(SESSION_KEY);
  closeModal('adminModal');
  showToast('Signed out.');
}

// ── MODAL HELPERS ────────────────────────────────

function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function closeIfBg(e, id) {
  if (e.target.id === id) closeModal(id);
}

// ── TOAST ────────────────────────────────────────

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2600);
}

// ── UTILITIES ────────────────────────────────────

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function esc(s) {
  if (!s) return '';
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(ts) {
  return new Date(ts).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}

// ── INIT ─────────────────────────────────────────

renderGrid();
