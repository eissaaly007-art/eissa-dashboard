// ===== الإعدادات =====
const WEBHOOK_URL = 'https://new-eissa-my-n8n-automation.hf.space/webhook/chat';
const API_URL = ''; // هيتم ملؤه بعد عمل Cloudflare Worker
const USE_MOCK = true; // مؤقتاً لحد ما نربط Notion API

// ===== بيانات تجريبية =====
const MOCK_ACCOUNTS = [
  {
    service: 'Netflix',
    email: 'test@example.com',
    status: 'Active',
    renewal_date: '2026-08-01',
    cost: 15.99,
    website: 'https://netflix.com'
  },
  {
    service: 'Spotify',
    email: 'test2@example.com',
    status: 'Active',
    renewal_date: '2026-09-01',
    cost: 9.99,
    website: 'https://spotify.com'
  }
];

// ===== الحالة =====
let accounts = [];
let chatHistory = [];

// ===== العناصر =====
const $ = id => document.getElementById(id);
const grid = $('accountsGrid');
const searchInput = $('searchInput');
const modal = $('modal');

// ===== تحميل البيانات =====
async function loadAccounts() {
  grid.innerHTML = '<div class="loading">جاري التحميل...</div>';
  try {
    if (USE_MOCK) {
      accounts = MOCK_ACCOUNTS;
    } else {
      const res = await fetch(`${API_URL}/accounts`);
      accounts = await res.json();
    }
    renderAccounts();
    updateStats();
  } catch (e) {
    grid.innerHTML = `<div class="loading">خطأ: ${e.message}</div>`;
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
    grid.innerHTML = '<div class="loading">مفيش حسابات 😅</div>';
    return;
  }

  grid.innerHTML = filtered.map(a => `
    <div class="account-card">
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

  // رسالة "جاري الكتابة"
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

    // لو الـ AI سجّل حساب، حدّث القائمة
    if (reply.includes('تم تسجيل') || reply.includes('سجلت')) {
      loadAccounts();
    }
  } catch (e) {
    typing.remove();
    addMessage('في مشكلة في الاتصال 😅 جرب تاني', 'bot');
  }
}

// ===== Modal =====
function openModal() { modal.classList.add('active'); }
function closeModal() { modal.classList.remove('active'); }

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

  accounts.push(data);
  renderAccounts();
  updateStats();
  closeModal();
}

// ===== Event Listeners =====
document.addEventListener('DOMContentLoaded', () => {
  loadAccounts();

  $('refreshBtn').addEventListener('click', loadAccounts);
  $('addBtn').addEventListener('click', openModal);
  $('closeModal').addEventListener('click', closeModal);
  $('saveAccount').addEventListener('click', saveAccount);
  $('sendBtn').addEventListener('click', sendMessage);

  $('chatInput').addEventListener('keypress', e => {
    if (e.key === 'Enter') sendMessage();
  });

  searchInput.addEventListener('input', e => renderAccounts(e.target.value));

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
