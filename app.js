// ===== الإعدادات =====
const WEBHOOK_URL = 'https://new-eissa-my-n8n-automation.hf.space/webhook/chat';
const API_URL = 'https://eissa-api-worker.eissaaly007.workers.dev';
const USE_MOCK = false;

// ===== الحالة =====
let accounts = [];
let tokens = [];
let chatHistory = [];
let currentTab = 'accounts';

// ===== العناصر =====
const $ = id => document.getElementById(id);
const accountsGrid = $('accountsGrid');
const tokensGrid = $('tokensGrid');
const searchInput = $('searchInput');
const tokenSearchInput = $('tokenSearchInput');
const modal = $('modal');
const modalBody = $('modalBody');
const modalTitle = $('modalTitle');

// ===== أمان: escape HTML =====
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/`/g, '&#96;');
}

// ===== التابات =====
function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tab);
  });
  document.querySelectorAll('.tab-content').forEach(c => {
    c.classList.toggle('active', c.id === `tab-${tab}`);
  });
  if (tab === 'accounts') loadAccounts();
  else loadTokens();
}

// ===== تحميل الحسابات =====
async function loadAccounts() {
  accountsGrid.innerHTML = '<div class="loading">جاري التحميل...</div>';
  try {
    const res = await fetch(`${API_URL}/accounts`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    accounts = (Array.isArray(data) ? data : []).filter(a => a.service && a.service.trim() !== '');
    renderAccounts(searchInput.value);
    updateStats();
  } catch (e) {
    console.error(e);
    accountsGrid.innerHTML = `<div class="loading">خطأ: ${escapeHtml(e.message)}</div>`;
  }
}

// ===== عرض الحسابات =====
function renderAccounts(filter = '') {
  const f = (filter || '').toLowerCase();
  const filtered = accounts.filter(a =>
    !f ||
    (a.service || '').toLowerCase().includes(f) ||
    (a.email || '').toLowerCase().includes(f) ||
    (a.website || '').toLowerCase().includes(f)
  );

  if (filtered.length === 0) {
    accountsGrid.innerHTML = '<div class="loading">مفيش حسابات 😅</div>';
    return;
  }

  accountsGrid.innerHTML = filtered.map(a => {
    const service = escapeHtml(a.service || '—');
    const status = escapeHtml(a.status || 'Active');
    const email = a.email ? `<div>📧 ${escapeHtml(a.email)}</div>` : '';
    const renewal = a.renewal_date ? `<div>📅 ${escapeHtml(a.renewal_date)}</div>` : '';
    const cost = a.cost ? `<div class="account-cost">💰 $${escapeHtml(a.cost)}</div>` : '';
    const website = a.website
      ? `<div>🌐 <a href="${escapeAttr(a.website)}" target="_blank" rel="noopener">${escapeHtml(a.website)}</a></div>`
      : '';

    return `
      <div class="account-card">
        <button class="account-delete" data-id="${escapeAttr(a.id)}" data-service="${escapeAttr(a.service || '')}" title="حذف">🗑️</button>
        <div class="account-header">
          <div class="account-service">${service}</div>
          <div class="account-status status-${status}">${status}</div>
        </div>
        <div class="account-info">
          ${email}
          ${renewal}
          ${cost}
          ${website}
        </div>
      </div>
    `;
  }).join('');
}

// ===== تحديث الإحصائيات =====
function updateStats() {
  $('statTotal').textContent = accounts.length;
  $('statActive').textContent = accounts.filter(a => a.status === 'Active').length;

  const soon = accounts.filter(a => {
    if (!a.renewal_date) return false;
    const diff = new Date(a.renewal_date) - new Date();
    return diff > 0 && diff < 30 * 24 * 60 * 60 * 1000;
  }).length;
  $('statSoon').textContent = soon;

  const total = accounts.reduce((s, a) => s + (Number(a.cost) || 0), 0);
  $('statCost').textContent = `$${total.toFixed(2)}`;
}

// ===== حذف حساب =====
async function deleteAccount(id, service) {
  if (!confirm(`متأكد إنك عايز تمسح "${service}"؟`)) return;
  try {
    const res = await fetch(`${API_URL}/delete/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || data.message || `HTTP ${res.status}`);
    }
    await loadAccounts();
  } catch (e) {
    console.error('Delete error:', e);
    alert(`في مشكلة في الحذف 😅\n${e.message}`);
  }
}

// ===== تحميل التوكينات =====
async function loadTokens() {
  tokensGrid.innerHTML = '<div class="loading">جاري التحميل...</div>';
  try {
    const res = await fetch(`${API_URL}/tokens`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    const data = await res.json();
    tokens = (Array.isArray(data) ? data : []).filter(t => t.service && t.service.trim() !== '');
    renderTokens(tokenSearchInput.value);
    updateTokenStats();
  } catch (e) {
    console.error(e);
    const msg = e.message.includes('TOKENS_DB_ID')
      ? '⚠️ قاعدة بيانات التوكينات مش متضبطة بعد'
      : `خطأ: ${escapeHtml(e.message)}`;
    tokensGrid.innerHTML = `<div class="loading">${msg}</div>`;
  }
}

// ===== عرض التوكينات =====
function renderTokens(filter = '') {
  const f = (filter || '').toLowerCase();
  const filtered = tokens.filter(t =>
    !f ||
    (t.service || '').toLowerCase().includes(f) ||
    (t.email || '').toLowerCase().includes(f) ||
    (t.notes || '').toLowerCase().includes(f)
  );

  if (filtered.length === 0) {
    tokensGrid.innerHTML = '<div class="loading">مفيش توكينات 😅</div>';
    return;
  }

  tokensGrid.innerHTML = filtered.map(t => {
    const service = escapeHtml(t.service || '—');
    const typeRaw = t.token_type || 'API Token';
    const typeClass = escapeAttr(typeRaw.replace(/\s+/g, '-'));
    const typeLabel = escapeHtml(typeRaw);
    const tokenVal = escapeHtml(t.token || '');
    const tokenHtml = t.token
      ? `<div class="token-value" data-token="${escapeAttr(t.token)}" onclick="toggleToken(this)">${tokenVal}</div>`
      : '';
    const email = t.email ? `<div>📧 ${escapeHtml(t.email)}</div>` : '';
    const notes = t.notes ? `<div>📝 ${escapeHtml(t.notes)}</div>` : '';
    const website = t.website
      ? `<div>🌐 <a href="${escapeAttr(t.website)}" target="_blank" rel="noopener">${escapeHtml(t.website)}</a></div>`
      : '';

    return `
      <div class="token-card">
        <button class="account-delete" data-id="${escapeAttr(t.id)}" data-service="${escapeAttr(t.service || '')}" title="حذف">🗑️</button>
        <div class="token-header">
          <div class="token-service">${service}</div>
          <div class="token-type type-${typeClass}">${typeLabel}</div>
        </div>
        ${tokenHtml}
        <div class="token-info">
          ${email}
          ${notes}
          ${website}
        </div>
      </div>
    `;
  }).join('');
}

// ===== تحديث إحصائيات التوكينات =====
function updateTokenStats() {
  $('statTokensTotal').textContent = tokens.length;
  $('statApiTokens').textContent = tokens.filter(t => t.token_type === 'API Token').length;
  $('statApiKeys').textContent = tokens.filter(t => t.token_type === 'API Key').length;
  $('statSecrets').textContent = tokens.filter(t => t.token_type === 'Secret').length;
}

// ===== حذف توكين =====
async function deleteToken(id, service) {
  if (!confirm(`متأكد إنك عايز تمسح توكين "${service}"؟`)) return;
  try {
    const res = await fetch(`${API_URL}/delete-token/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || data.message || `HTTP ${res.status}`);
    }
    await loadTokens();
  } catch (e) {
    console.error('Delete error:', e);
    alert(`في مشكلة في الحذف 😅\n${e.message}`);
  }
}

// ===== إظهار/إخفاء التوكين =====
window.toggleToken = function(el) {
  const isHidden = el.classList.toggle('hidden');
  if (isHidden) {
    el.textContent = '••••••••••••';
  } else {
    el.textContent = el.dataset.token || '';
  }
};

// ===== الشات =====
function addMessage(text, who = 'user') {
  const chat = $('chatMessages');
  const msg = document.createElement('div');
  msg.className = `msg ${who}`;

  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar';
  avatar.textContent = who === 'user' ? '👤' : '🤖';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';
  bubble.textContent = text;

  msg.appendChild(avatar);
  msg.appendChild(bubble);
  chat.appendChild(msg);
  chat.scrollTop = chat.scrollHeight;
  chatHistory.push({ role: who, text });
}

async function sendMessage() {
  const input = $('chatInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  addMessage(text, 'user');

  const typing = document.createElement('div');
  typing.className = 'msg bot';
  const tAvatar = document.createElement('div');
  tAvatar.className = 'msg-avatar';
  tAvatar.textContent = '🤖';
  const tBubble = document.createElement('div');
  tBubble.className = 'msg-bubble';
  tBubble.textContent = '...';
  typing.appendChild(tAvatar);
  typing.appendChild(tBubble);
  $('chatMessages').appendChild(typing);
  $('chatMessages').scrollTop = $('chatMessages').scrollHeight;

  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatInput: text,
        message: text,
        sessionId: 'eissa-web'
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    typing.remove();
    const reply = data.output || data.reply || data.message || data.text || 'تم!';
    addMessage(reply, 'bot');

    if (/تم تسجيل|سجلت|سجل|تم الحفظ|أضفت/.test(reply)) {
      setTimeout(() => {
        if (currentTab === 'accounts') loadAccounts();
        else loadTokens();
      }, 1000);
    }
  } catch (e) {
    console.error(e);
    typing.remove();
    addMessage('في مشكلة في الاتصال 😅 جرب تاني', 'bot');
  }
}

// ===== Modal =====
function openModal() {
  if (currentTab === 'accounts') {
    modalTitle.textContent = 'حساب جديد';
    modalBody.innerHTML = `
      <input type="text" id="fService" placeholder="اسم الخدمة (مثال: Netflix)">
      <input type="email" id="fEmail" placeholder="الإيميل">
      <select id="fStatus">
        <option value="Active">Active</option>
        <option value="Trial">Trial</option>
        <option value="Paused">Paused</option>
        <option value="Canceled">Canceled</option>
      </select>
      <input type="date" id="fRenewal" placeholder="تاريخ التجديد">
      <input type="number" id="fCost" placeholder="التكلفة" step="0.01">
      <input type="url" id="fWebsite" placeholder="رابط الموقع">
      <button class="btn-neon" id="saveAccount">حفظ</button>
    `;
    $('saveAccount').addEventListener('click', saveAccount);
  } else {
    modalTitle.textContent = 'توكين جديد';
    modalBody.innerHTML = `
      <input type="text" id="tService" placeholder="اسم الخدمة (مثال: GitHub)">
      <select id="tType">
        <option value="API Token">API Token</option>
        <option value="API Key">API Key</option>
        <option value="Secret">Secret</option>
        <option value="Password">Password</option>
        <option value="Webhook">Webhook</option>
      </select>
      <textarea id="tToken" placeholder="التوكن / المفتاح"></textarea>
      <input type="email" id="tEmail" placeholder="الإيميل (اختياري)">
      <input type="url" id="tWebsite" placeholder="رابط الموقع (اختياري)">
      <input type="text" id="tNotes" placeholder="ملاحظات (اختياري)">
      <button class="btn-neon" id="saveToken">حفظ</button>
    `;
    $('saveToken').addEventListener('click', saveToken);
  }
  modal.classList.add('active');
}

function closeModal() {
  modal.classList.remove('active');
}

async function saveAccount() {
  const data = {
    service: $('fService').value.trim(),
    email: $('fEmail').value.trim(),
    status: $('fStatus').value,
    renewal_date: $('fRenewal').value || null,
    cost: $('fCost').value ? Number($('fCost').value) : null,
    website: $('fWebsite').value.trim() || null
  };
  if (!data.service || !data.email) {
    alert('لازم اسم الخدمة والإيميل يا باشا! 🙏');
    return;
  }
  try {
    const res = await fetch(`${API_URL}/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    closeModal();
    await loadAccounts();
  } catch (e) {
    console.error(e);
    alert('في مشكلة في الحفظ 😅');
  }
}

async function saveToken() {
  const data = {
    service: $('tService').value.trim(),
    token_type: $('tType').value,
    token: $('tToken').value.trim(),
    email: $('tEmail').value.trim() || null,
    website: $('tWebsite').value.trim() || null,
    notes: $('tNotes').value.trim() || null
  };
  if (!data.service || !data.token) {
    alert('لازم اسم الخدمة والتوكن يا باشا! 🙏');
    return;
  }
  try {
    const res = await fetch(`${API_URL}/tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    closeModal();
    await loadTokens();
  } catch (e) {
    console.error(e);
    alert('في مشكلة في الحفظ 😅');
  }
}

// ===== Event Listeners =====
document.addEventListener('DOMContentLoaded', () => {
  loadAccounts();

  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });

  $('refreshBtn').addEventListener('click', () => {
    if (currentTab === 'accounts') loadAccounts();
    else loadTokens();
  });
  $('addBtn').addEventListener('click', openModal);
  $('closeModal').addEventListener('click', closeModal);
  $('sendBtn').addEventListener('click', sendMessage);

  $('chatInput').addEventListener('keypress', e => {
    if (e.key === 'Enter') sendMessage();
  });

  searchInput.addEventListener('input', e => renderAccounts(e.target.value));
  tokenSearchInput.addEventListener('input', e => renderTokens(e.target.value));

  accountsGrid.addEventListener('click', e => {
    const btn = e.target.closest('.account-delete');
    if (!btn) return;
    deleteAccount(btn.dataset.id, btn.dataset.service);
  });

  tokensGrid.addEventListener('click', e => {
    const btn = e.target.closest('.account-delete');
    if (!btn) return;
    deleteToken(btn.dataset.id, btn.dataset.service);
  });

  $('clearChat').addEventListener('click', () => {
    $('chatMessages').innerHTML = `
      <div class="msg bot">
        <div class="msg-avatar">🤖</div>
        <div class="msg-bubble">أهلاً يا عيسى! 👋 أنا زكي، جاهز نسجل حساباتك؟</div>
      </div>
    `;
    chatHistory = [];
  });

  modal.addEventListener('click', e => {
    if (e.target === modal) closeModal();
  });
});
