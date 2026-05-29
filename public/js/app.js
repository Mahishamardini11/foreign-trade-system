// --- APP STATE ---
let currentUser = null;
let currentWallet = { USD: 0, EUR: 0, GBP: 0, JPY: 0, AUD: 0 };
let currentRates = { USD: 1, EUR: 0.92, GBP: 0.79, JPY: 156.40, AUD: 1.51 };
let rateHistory = {
  EUR: [0.918, 0.921, 0.919, 0.922, 0.920, 0.923, 0.920],
  GBP: [0.785, 0.788, 0.786, 0.790, 0.789, 0.791, 0.790],
  JPY: [156.1, 156.3, 156.2, 156.5, 156.4, 156.6, 156.40],
  AUD: [1.502, 1.508, 1.505, 1.512, 1.510, 1.514, 1.510]
};
let activeTicketId = null;

// --- DOM ELEMENTS ---
const authSection = document.getElementById('auth-section');
const dashboardSection = document.getElementById('dashboard-section');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const toast = document.getElementById('toast');

// Dashboard Elements
const pageTitle = document.getElementById('page-title');
const userDisplayName = document.getElementById('user-display-name');
const btnLogout = document.getElementById('btn-logout');
const navItems = document.querySelectorAll('.nav-menu .nav-item');
const panels = document.querySelectorAll('.dashboard-panel');

// Markets / Rates Elements
const marketRatesGrid = document.getElementById('market-rates-grid');
const chartCurrencySelect = document.getElementById('chart-currency-select');
const liveChartSvg = document.getElementById('live-chart-svg');

// Calculator Elements
const calcAmount = document.getElementById('calc-amount');
const calcResult = document.getElementById('calc-result');
const calcFrom = document.getElementById('calc-from');
const calcTo = document.getElementById('calc-to');
const calcRateDisplay = document.getElementById('calc-rate-display');
const btnCalcTrade = document.getElementById('btn-calc-trade');

// Portfolio Elements
const totalBalanceUsd = document.getElementById('total-balance-usd');
const walletBalancesGrid = document.getElementById('wallet-balances-grid');
const tradeHistoryTableBody = document.getElementById('trade-history-table-body');

// Swap Elements
const tradeAmount = document.getElementById('trade-amount');
const tradeReceiveEst = document.getElementById('trade-receive-est');
const tradeFromCurrency = document.getElementById('trade-from-currency');
const tradeToCurrency = document.getElementById('trade-to-currency');
const availableSellBal = document.getElementById('available-sell-bal');
const availableBuyBal = document.getElementById('available-buy-bal');
const tradeRateSummary = document.getElementById('trade-rate-summary');
const btnSubmitTrade = document.getElementById('btn-submit-trade');
const btnReverseSwap = document.getElementById('btn-reverse-swap-currencies');

// Support Elements
const supportTicketForm = document.getElementById('support-ticket-form');
const ticketsListContainer = document.getElementById('tickets-list-container');
const ticketModal = document.getElementById('ticket-modal');
const modalCloseBackdrop = document.getElementById('modal-close-backdrop');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnModalDone = document.getElementById('btn-modal-done');
const modalTicketDetails = document.getElementById('modal-ticket-details');

const supportModal = document.getElementById('support-modal');
const supportModalCloseBackdrop = document.getElementById('support-modal-close-backdrop');
const btnCloseSupportModal = document.getElementById('btn-close-support-modal');
const supportModalTitle = document.getElementById('support-modal-title');
const supportTicketThreadInfo = document.getElementById('support-ticket-thread-info');
const supportChatThread = document.getElementById('support-chat-thread');
const supportReplyForm = document.getElementById('support-reply-form');
const supportReplyMessage = document.getElementById('support-reply-message');

// --- NOTIFICATION HELPER ---
function showToast(message, type = 'info') {
  toast.innerText = message;
  toast.className = `toast ${type}`;
  toast.classList.remove('hidden');
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 4000);
}

// --- AUTH HANDLERS ---
tabLogin.addEventListener('click', () => {
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  loginForm.classList.add('active');
  registerForm.classList.remove('active');
});

tabRegister.addEventListener('click', () => {
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  registerForm.classList.add('active');
  loginForm.classList.remove('active');
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const u = document.getElementById('login-username').value;
  const p = document.getElementById('login-password').value;

  try {
    const data = await ApiService.login(u, p);
    showToast(data.message, 'success');
    currentUser = data.username;
    initDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const u = document.getElementById('register-username').value;
  const p = document.getElementById('register-password').value;

  try {
    const data = await ApiService.register(u, p);
    showToast(data.message, 'success');
    currentUser = data.username;
    initDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

btnLogout.addEventListener('click', () => {
  ApiService.clearToken();
  currentUser = null;
  dashboardSection.classList.add('hidden');
  authSection.classList.remove('hidden');
  showToast('Logged out securely', 'info');
});

// --- NAVIGATION & ROUTING ---
navItems.forEach(item => {
  item.addEventListener('click', () => {
    navItems.forEach(n => n.classList.remove('active'));
    item.classList.add('active');

    const target = item.getAttribute('data-target');
    panels.forEach(p => p.classList.remove('active'));
    document.getElementById(target).classList.add('active');

    // Title mapping
    const titleMap = {
      'panel-market': 'Market Desk',
      'panel-portfolio': 'Wallet & Portfolio',
      'panel-trade': 'Instant Swap Portal',
      'panel-support': 'Support Ticketing Desk'
    };
    pageTitle.innerText = titleMap[target] || 'Desk';
    
    refreshData();
  });
});

// --- INITIALIZE PORTAL ---
async function initDashboard() {
  authSection.classList.add('hidden');
  dashboardSection.classList.remove('hidden');
  userDisplayName.innerText = currentUser;

  // Refresh basic info
  await refreshData();

  // Start active timers
  setInterval(refreshRates, 3000);
}

// Auto-login if token is already present
window.addEventListener('DOMContentLoaded', async () => {
  if (ApiService.getToken()) {
    try {
      const data = await ApiService.getProfile();
      currentUser = data.username;
      initDashboard();
    } catch (err) {
      ApiService.clearToken();
    }
  }
  // Initialize baseline calculator rates
  calcAmount.addEventListener('input', updateCalculator);
  calcFrom.addEventListener('change', updateCalculator);
  calcTo.addEventListener('change', updateCalculator);
  
  // Instant Trade Panel calculations
  tradeAmount.addEventListener('input', calculateSwapReceived);
  tradeFromCurrency.addEventListener('change', () => {
    calculateSwapReceived();
    updateAvailableLabels();
  });
  tradeToCurrency.addEventListener('change', () => {
    calculateSwapReceived();
    updateAvailableLabels();
  });

  // Rates chart setup
  chartCurrencySelect.addEventListener('change', () => {
    renderLiveChart(chartCurrencySelect.value);
  });
});

// --- LIVE RATES SYSTEM ---
async function refreshRates() {
  try {
    const data = await ApiService.getRates();
    const oldRates = { ...currentRates };
    currentRates = data.rates;

    // Push into historical trackers for chart
    for (let c in currentRates) {
      if (c !== 'USD' && rateHistory[c]) {
        rateHistory[c].push(currentRates[c]);
        if (rateHistory[c].length > 10) rateHistory[c].shift();
      }
    }

    renderRatesGrid(oldRates);
    updateCalculator();
    calculateSwapReceived();
    renderLiveChart(chartCurrencySelect.value);
  } catch (e) {
    console.error('Error fetching rates', e);
  }
}

function renderRatesGrid(oldRates) {
  marketRatesGrid.innerHTML = '';
  const currencies = ['EUR', 'GBP', 'JPY', 'AUD'];

  currencies.forEach(curr => {
    const rate = currentRates[curr];
    const prevRate = oldRates[curr] || rate;
    const diff = (rate - prevRate).toFixed(4);
    const percent = ((rate - prevRate) / prevRate * 100).toFixed(3);

    let direction = 'up';
    let sign = '+';
    if (rate < prevRate) {
      direction = 'down';
      sign = '';
    } else if (rate === prevRate) {
      direction = 'up'; // keep positive tone
      sign = '±';
    }

    const card = document.createElement('div');
    card.className = 'ticker-card';
    card.innerHTML = `
      <div class="ticker-pair">
        <span>${curr} / USD</span>
        <span class="ticker-change ${direction}">${sign}${percent}%</span>
      </div>
      <div class="ticker-rate">${rate}</div>
      <div class="ticker-change ${direction}">
        ${direction === 'up' ? '▲' : '▼'} ${diff} vs prev tick
      </div>
    `;
    marketRatesGrid.appendChild(card);
  });
}

// --- SVG CHART RENDERING ---
function renderLiveChart(curr) {
  const prices = rateHistory[curr] || [1.0];
  const maxPrice = Math.max(...prices);
  const minPrice = Math.min(...prices);
  const range = maxPrice - minPrice === 0 ? 1 : maxPrice - minPrice;

  // Render path elements in SVG
  const width = 600;
  const height = 300;
  const padding = 30;

  const points = prices.map((price, index) => {
    const x = padding + (index / (prices.length - 1)) * (width - 2 * padding);
    const y = height - padding - ((price - minPrice) / range) * (height - 2 * padding);
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(' L ')}`;
  
  // Create solid filled area under the line
  const areaD = `${pathD} L ${padding + (prices.length - 1) * (width - 2 * padding) / (prices.length - 1)},${height - padding} L ${padding},${height - padding} Z`;

  liveChartSvg.innerHTML = `
    <defs>
      <linearGradient id="chart-gradient" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--color-primary)" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="var(--color-primary)" stop-opacity="0.0"/>
      </linearGradient>
      <linearGradient id="chart-stroke-gradient" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="var(--color-primary)"/>
        <stop offset="100%" stop-color="var(--color-accent)"/>
      </linearGradient>
    </defs>
    
    <!-- Grid helper lines -->
    <line x1="${padding}" y1="${padding}" x2="${width - padding}" y2="${padding}" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>
    <line x1="${padding}" y1="${height/2}" x2="${width - padding}" y2="${height/2}" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>
    <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>

    <!-- Fill Area -->
    <path class="chart-area" d="${areaD}"></path>
    <!-- Secondary glowing blur -->
    <path class="chart-glow-path" d="${pathD}"></path>
    <!-- Primary Line -->
    <path class="chart-path" d="${pathD}"></path>

    <!-- Point Circles -->
    ${points.map((pt, i) => `<circle cx="${pt.split(',')[0]}" cy="${pt.split(',')[1]}" r="4" fill="#fff" stroke="var(--color-primary)" stroke-width="2"/>`).join('')}
  `;
}

// --- QUICK CALCULATOR SYSTEM ---
function updateCalculator() {
  const from = calcFrom.value;
  const to = calcTo.value;
  const amt = parseFloat(calcAmount.value) || 0;

  if (from === to) {
    calcResult.value = amt;
    calcRateDisplay.innerText = `1.0000 ${to}/${from}`;
    return;
  }

  const fromRate = currentRates[from];
  const toRate = currentRates[to];
  const rate = toRate / fromRate;

  calcRateDisplay.innerText = `${rate.toFixed(5)} ${to}/${from}`;
  calcResult.value = (amt * rate).toFixed(4);
}

// Redirect quick calculator to active trading desk
btnCalcTrade.addEventListener('click', () => {
  tradeAmount.value = calcAmount.value;
  tradeFromCurrency.value = calcFrom.value;
  tradeToCurrency.value = calcTo.value;

  // Click target panel
  const tradeNavBtn = document.querySelector('.nav-item[data-target="panel-trade"]');
  tradeNavBtn.click();
});

// --- CORE REFRESH UTILITIES ---
async function refreshData() {
  try {
    const walletData = await ApiService.getWallet();
    currentWallet = walletData.wallet;
    updateWalletDisplays();

    const tradeData = await ApiService.getTradeHistory();
    renderTradeHistory(tradeData.trades);

    const ticketData = await ApiService.getSupportTickets();
    renderTicketsList(ticketData.tickets);
  } catch (e) {
    console.error('Failed refreshing metrics', e);
  }
}

function updateWalletDisplays() {
  // Update Portfolio grid
  walletBalancesGrid.innerHTML = '';
  let estTotalUsd = 0;

  for (let curr in currentWallet) {
    const amt = currentWallet[curr];
    const rateVsUsd = currentRates[curr];
    const valInUsd = amt / rateVsUsd;
    estTotalUsd += valInUsd;

    const card = document.createElement('div');
    card.className = 'wallet-card';
    card.innerHTML = `
      <div class="wallet-currency">
        <span>${curr}</span>
      </div>
      <div class="wallet-balance">${amt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</div>
      <small style="color:var(--color-text-muted)">≈ $${valInUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} USD</small>
    `;
    walletBalancesGrid.appendChild(card);
  }

  totalBalanceUsd.innerText = `$${estTotalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  updateAvailableLabels();
}

function updateAvailableLabels() {
  const sellCur = tradeFromCurrency.value;
  const buyCur = tradeToCurrency.value;

  const sellBal = currentWallet[sellCur] || 0;
  const buyBal = currentWallet[buyCur] || 0;

  availableSellBal.innerText = `${sellBal.toLocaleString()} ${sellCur}`;
  availableBuyBal.innerText = `${buyBal.toLocaleString()} ${buyCur}`;
}

function calculateSwapReceived() {
  const from = tradeFromCurrency.value;
  const to = tradeToCurrency.value;
  const amt = parseFloat(tradeAmount.value) || 0;

  const fromRate = currentRates[from];
  const toRate = currentRates[to];
  const rate = toRate / fromRate;

  tradeRateSummary.innerText = `1 ${from} = ${rate.toFixed(6)} ${to}`;
  tradeReceiveEst.value = (amt * rate).toFixed(4);
}

btnReverseSwap.addEventListener('click', () => {
  const temp = tradeFromCurrency.value;
  tradeFromCurrency.value = tradeToCurrency.value;
  tradeToCurrency.value = temp;

  calculateSwapReceived();
  updateAvailableLabels();
});

// --- CORE TRANSACTION SWAP EXECUTION (TICKET SYSTEM INTEGRATION) ---
btnSubmitTrade.addEventListener('click', async () => {
  const from = tradeFromCurrency.value;
  const to = tradeToCurrency.value;
  const amt = parseFloat(tradeAmount.value) || 0;

  if (amt <= 0) {
    showToast('Enter a valid swap value', 'error');
    return;
  }

  try {
    const result = await ApiService.executeTrade(from, to, amt);
    showToast(result.message, 'success');
    
    // Refresh portfolio
    await refreshData();

    // Show Transaction / Order Ticket Granted (Authentic representation of security ticket)
    showTradeTicketModal(result.ticket);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

function showTradeTicketModal(ticket) {
  modalTicketDetails.innerHTML = `
    <div class="trade-ticket-card">
      <div class="ticket-header-receipt">
        <div class="receipt-logo">APEX GLOBAL</div>
        <div style="font-size:0.75rem; color:var(--color-text-muted)">OFFICIAL TRADE RECEIPT & SYSTEM TICKET</div>
      </div>
      <div class="ticket-row-receipt">
        <span>TICKET ID</span>
        <span style="color:var(--color-primary); font-weight:bold">${ticket.id}</span>
      </div>
      <div class="ticket-row-receipt">
        <span>TIMESTAMP</span>
        <span>${new Date(ticket.timestamp).toLocaleString()}</span>
      </div>
      <div class="ticket-row-receipt">
        <span>TRADER CLIENT</span>
        <span>${ticket.username.toUpperCase()}</span>
      </div>
      <div class="ticket-row-receipt">
        <span>CURRENCY SOLD</span>
        <span style="color:var(--color-danger)">-${ticket.amountSent.toFixed(2)} ${ticket.fromCurrency}</span>
      </div>
      <div class="ticket-row-receipt">
        <span>CURRENCY ACQUIRED</span>
        <span style="color:var(--color-success)">+${ticket.amountReceived.toFixed(4)} ${ticket.toCurrency}</span>
      </div>
      <div class="ticket-row-receipt">
        <span>EXECUTION RATE</span>
        <span>1 ${ticket.fromCurrency} = ${ticket.rate.toFixed(6)} ${ticket.toCurrency}</span>
      </div>
      <div class="ticket-row-receipt" style="border-bottom:none; margin-top:8px">
        <span style="font-size:0.7rem; color:var(--color-text-muted); text-align:center; width:100%">
          This system-granted ticket serves as complete ledger confirmation. Protected by cryptographic session verification.
        </span>
      </div>
    </div>
  `;
  ticketModal.classList.remove('hidden');
}

// Close Ticket modal
const closeModal = () => ticketModal.classList.add('hidden');
btnCloseModal.addEventListener('click', closeModal);
btnModalDone.addEventListener('click', closeModal);
modalCloseBackdrop.addEventListener('click', closeModal);

// --- RENDER TRADE HISTORY ---
function renderTradeHistory(history) {
  tradeHistoryTableBody.innerHTML = '';
  if (history.length === 0) {
    tradeHistoryTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--color-text-muted)">No transactions performed yet</td></tr>`;
    return;
  }

  history.forEach(tx => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:var(--color-primary); font-weight:bold">${tx.id}</td>
      <td>${new Date(tx.timestamp).toLocaleString()}</td>
      <td>${tx.fromCurrency} ➔ ${tx.toCurrency}</td>
      <td style="color:var(--color-danger)">-${tx.amountSent.toLocaleString()} ${tx.fromCurrency}</td>
      <td style="color:var(--color-success)">+${tx.amountReceived.toLocaleString()} ${tx.toCurrency}</td>
      <td>${tx.rate}</td>
      <td><button class="btn btn-secondary" style="padding:6px 12px; font-size:0.8rem" onclick='showHistoricalTicket(${JSON.stringify(tx)})'>View Ticket</button></td>
    `;
    tradeHistoryTableBody.appendChild(tr);
  });
}

// Global hook to view old tickets
window.showHistoricalTicket = function(ticket) {
  showTradeTicketModal(ticket);
};

// --- SUPPORT TICKETS SYSTEM ---
supportTicketForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const cat = document.getElementById('ticket-category').value;
  const subj = document.getElementById('ticket-subject').value;
  const assoc = document.getElementById('ticket-assoc-id').value;
  const msg = document.getElementById('ticket-message').value;

  try {
    const result = await ApiService.createSupportTicket(subj, cat, msg, assoc);
    showToast(result.message, 'success');
    supportTicketForm.reset();
    refreshData();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

function renderTicketsList(tickets) {
  ticketsListContainer.innerHTML = '';
  if (tickets.length === 0) {
    ticketsListContainer.innerHTML = `<div style="text-align:center; color:var(--color-text-muted); padding:20px 0;">No active support tickets.</div>`;
    return;
  }

  tickets.forEach(t => {
    const row = document.createElement('div');
    row.className = 'ticket-row';
    row.addEventListener('click', () => openSupportTicketModal(t));
    row.innerHTML = `
      <div class="ticket-info">
        <span class="ticket-id-tag">${t.id} - ${t.category}</span>
        <span class="ticket-subj">${t.subject}</span>
        <span class="ticket-date">Created ${new Date(t.createdAt).toLocaleDateString()}</span>
      </div>
      <div>
        <span class="ticket-status-badge ${t.status}">${t.status}</span>
      </div>
    `;
    ticketsListContainer.appendChild(row);
  });
}

// Open active Support Discussion modal
async function openSupportTicketModal(ticket) {
  activeTicketId = ticket.id;
  supportModalTitle.innerText = `Support Desk ticket: ${ticket.id}`;
  
  supportTicketThreadInfo.innerHTML = `
    <div style="font-size:0.9rem; margin-bottom:4px"><strong>Category:</strong> ${ticket.category}</div>
    <div style="font-size:0.9rem; margin-bottom:4px"><strong>Subject:</strong> ${ticket.subject}</div>
    <div style="font-size:0.9rem; margin-bottom:4px"><strong>Associated Trade:</strong> ${ticket.associatedTradeId}</div>
    <div style="font-size:0.9rem; color:var(--color-text-muted)"><strong>Query details:</strong> ${ticket.message}</div>
  `;

  renderChatThread(ticket);
  supportModal.classList.remove('hidden');

  // Start polling ticket occasionally while open to catch simulated response
  const pollInterval = setInterval(async () => {
    if (supportModal.classList.contains('hidden') || activeTicketId !== ticket.id) {
      clearInterval(pollInterval);
      return;
    }
    try {
      const ticketData = await ApiService.getSupportTickets();
      const latestTicket = ticketData.tickets.find(t => t.id === ticket.id);
      if (latestTicket) {
        renderChatThread(latestTicket);
      }
    } catch(e) {}
  }, 3000);
}

function renderChatThread(ticket) {
  supportChatThread.innerHTML = '';
  
  // Standard opening client bubble
  const initBubble = document.createElement('div');
  initBubble.className = 'chat-bubble Client';
  initBubble.innerHTML = `
    <span>${ticket.message}</span>
    <span class="bubble-meta">${new Date(ticket.createdAt).toLocaleTimeString()}</span>
  `;
  supportChatThread.appendChild(initBubble);

  // Render all subsequent responses
  ticket.replies.forEach(rep => {
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${rep.sender === 'Client' ? 'Client' : 'System'}`;
    bubble.innerHTML = `
      <strong style="font-size:0.75rem">${rep.sender}</strong>
      <span>${rep.message}</span>
      <span class="bubble-meta">${new Date(rep.timestamp).toLocaleTimeString()}</span>
    `;
    supportChatThread.appendChild(bubble);
  });

  // Scroll to bottom
  supportChatThread.scrollTop = supportChatThread.scrollHeight;
}

// Submit reply
supportReplyForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = supportReplyMessage.value;
  if (!msg) return;

  try {
    const result = await ApiService.replyToTicket(activeTicketId, msg);
    supportReplyMessage.value = '';
    renderChatThread(result.ticket);
    refreshData();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

const closeSupportModal = () => {
  supportModal.classList.add('hidden');
  activeTicketId = null;
};
btnCloseSupportModal.addEventListener('click', closeSupportModal);
supportModalCloseBackdrop.addEventListener('click', closeSupportModal);
