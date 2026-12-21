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
    if (!res.ok) throw new Error('فشل التحميل');
    accounts = await res.json();
    accounts = accounts.filter(a => a.service && a.service.trim() !== '');
    renderAccounts();
    updateStats();
  } catch (e) {
    accountsGrid.innerHTML = `<div class="loading">خطأ: ${e.message}</div>`;
  }
}

// ===== عرض الحسابات =====
function renderAccounts(filter = '') {
  const filtered = accounts.filter(a =>
    !filter ||
    a.service?.toLowerCase().includes(filter.toLowerCase()) ||
    a.email?.toLowerCase().includes(filter.toLowerCase()) ||
    a.website?.toLowerCase().includes(filter.toLowerCase())
  );

  if (filtered.length === 0) {
    accountsGrid.innerHTML = '<div class="loading">مفيش حسابات 😅</div>';
    return;
  }

  accountsGrid.innerHTML = filtered.map(a => `
    <div class="account-card">
      <button class="account-delete" onclick="deleteAccount('${a.id}', '${a.service}')" title="حذف">🗑️</button>
      <div class="account-header">
        <div class="account-service">${a.service || '—'}</div>
        <div class="account-status status-${a.status || 'Active'}">${a.status || 'Active'}</div>
      </div>
      <div class="account-info">
        ${a.email ? `<div>📧 ${a.email}</div>` : ''}
        ${a.renewal_date ? `<div>📅 ${a.renewal_date}</div>` : ''}
        ${a.cost ? `<div class="account-cost">💰 $${a.cost}</div>` : ''}
        ${a.website ? `<div>🌐 <a href="${a.website}" target="_blank" style="color:var(--neon-cyan)">${a.website}</a></div>` : ''}
      </div>
    </div>
  `).join('');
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
    const res = await fetch(`${API_URL}/delete/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('فشل الحذف');
    await loadAccounts();
  } catch (e) {
    alert('في مشكلة في الحذف 😅');
  }
}

// ===== تحميل التوكينات =====
async function loadTokens() {
  tokensGrid.innerHTML = '<div class="loading">جاري التحميل...</div>';
  try {
    const res = await fetch(`${API_URL}/tokens`);
    if (!res.ok) throw new Error('فشل التحميل');
    tokens = await res.json();
    tokens = tokens.filter(t => t.service && t.service.trim() !== '');
    renderTokens();
    updateTokenStats();
  } catch (e) {
    tokensGrid.innerHTML = `<div class="loading">خطأ: ${e.message}</div>`;
  }
}

// ===== عرض التوكينات =====
function renderTokens(filter = '') {
  const filtered = tokens.filter(t =>
    !filter ||
    t.service?.toLowerCase().includes(filter.toLowerCase()) ||
    t.email?.toLowerCase().includes(filter.toLowerCase()) ||
    t.notes?.toLowerCase().includes(filter.toLowerCase())
  );

  if (filtered.length === 0) {
    tokensGrid.innerHTML = '<div class="loading">مفيش توكينات 😅</div>';
    return;
  }

  tokensGrid.innerHTML = filtered.map(t => `
    <div class="token-card">
      <button class="account-delete" onclick="deleteToken('${t.id}', '${t.service}')" title="حذف">🗑️</button>
      <div class="token-header">
        <div class="token-service">${t.service || '—'}</div>
        <div class="token-type type-${(t.token_type || 'API Token').replace(' ', '-')}">${t.token_type || 'API Token'}</div>
      </div>
      ${t.token ? `<div class="token-value" onclick="toggleToken(this)">${t.token}</div>` : ''}
      <div class="token-info">
        ${t.email ? `<div>📧 ${t.email}</div>` : ''}
        ${t.notes ? `<div>📝 ${t.notes}</div>` : ''}
        ${t.website ? `<div>🌐 <a href="${t.website}" target="_blank" style="color:var(--neon-cyan)">${t.website}</a></div>` : ''}
      </div>
    </div>
  `).join('');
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
    const res = await fetch(`${API_URL}/delete-token/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('فشل الحذف');
    await loadTokens();
  } catch (e) {
    alert('في مشكلة في الحذف 😅');
  }
}

// ===== إظهار/إخفاء التوكين =====
function toggleToken(el) {
  el.classList.toggle('hidden');
  if (el.classList.contains('hidden')) {
    el.textContent = '••••••••••••';
  } else {
    el.textContent = el.dataset.token || el.textContent;
  }
}

// ===== الشات =====
function addMessage(text, who = 'user') {
  const chat = $('chatMessages');
  const msg = document.createElement('div');
  msg.className = `msg ${who}`;
  msg.innerHTML = `
    <div class="msg-avatar">${who === 'user' ? '👤' : '🤖'}</div>
    <div class="msg-bubble">${text}</div>
  `;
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
  typing.innerHTML = `
    <div class="msg-avatar">🤖</div>
    <div class="msg-bubble">...</div>
  `;
  $('chatMessages').appendChild(typing);
  $('chatMessages').scrollTop = $('chatMessages').scrollHeight;

  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        sessionId: 'eissa-web'
      })
    });
    const data = await res.json();
    typing.remove();
    const reply = data.output || data.reply || data.message || data.text || 'تم!';
    addMessage(reply, 'bot');

    if (reply.includes('تم تسجيل') || reply.includes('سجلت') || reply.includes('سجل')) {
      setTimeout(() => {
        if (currentTab === 'accounts') loadAccounts();
        else loadTokens();
      }, 1000);
    }
  } catch (e) {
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
    if (!res.ok) throw new Error('فشل الحفظ');
    closeModal();
    await loadAccounts();
  } catch (e) {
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
    if (!res.ok) throw new Error('فشل الحفظ');
    closeModal();
    await loadTokens();
  } catch (e) {
    alert('في مشكلة في الحفظ 😅');
  }
}

// ===== Event Listeners =====
document.addEventListener('DOMContentLoaded', () => {
  loadAccounts();

  // Tabs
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

  $('clearChat').addEventListener('click', () => {
    $('chatMessages').innerHTML = `
      <div class="msg bot">
        <div class="msg-avatar">🤖</div>
        <div class="msg-bubble">أهلاً يا عيسى! 👋 أنا زكي، جاهز نسجل حساباتك؟</div>
      </div>
    `;
    chatHistory = [];
  });
});
