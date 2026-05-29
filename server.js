const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- MOCK DATABASE ---
const users = [];
const wallets = {}; // username -> { USD, EUR, GBP, JPY, AUD }
const trades = [];  // Array of trade transactions
const tickets = []; // Support tickets

// Sample initial currency rates vs 1 USD
let baseRates = {
  EUR: 0.92,
  GBP: 0.79,
  JPY: 156.40,
  AUD: 1.51,
  USD: 1.00
};

// Slightly fluctuate rates to simulate a real live forex market
setInterval(() => {
  for (let key in baseRates) {
    if (key !== 'USD') {
      const change = (Math.random() - 0.5) * 0.002 * baseRates[key];
      baseRates[key] = parseFloat((baseRates[key] + change).toFixed(4));
    }
  }
}, 3000);

// Helper function to authenticate using mock tokens
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Access token required' });
  const token = authHeader.split(' ')[1];
  const user = users.find(u => u.token === token);
  if (!user) return res.status(403).json({ error: 'Invalid or expired token' });
  req.user = user;
  next();
}

// --- AUTH API ---
app.post('/api/auth/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  if (users.find(u => u.username === username.toLowerCase())) {
    return res.status(400).json({ error: 'Username already exists' });
  }

  const token = `TGT-${Math.random().toString(36).substr(2, 9).toUpperCase()}`; // Ticket Granting Token!
  const newUser = { username: username.toLowerCase(), password, token };
  users.push(newUser);

  // Initialize starting wallet with $10,000 USD
  wallets[newUser.username] = {
    USD: 10000.00,
    EUR: 0.00,
    GBP: 0.00,
    JPY: 0.00,
    AUD: 0.00
  };

  res.status(201).json({ message: 'User registered successfully', token, username: newUser.username });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username.toLowerCase() && u.password === password);
  if (!user) return res.status(400).json({ error: 'Invalid credentials' });

  // Update token on login
  user.token = `TGT-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
  res.json({ message: 'Login successful', token: user.token, username: user.username });
});

// --- USER & WALLET API ---
app.get('/api/user/profile', authenticateToken, (req, res) => {
  res.json({ username: req.user.username });
});

app.get('/api/user/wallet', authenticateToken, (req, res) => {
  const wallet = wallets[req.user.username] || { USD: 0, EUR: 0, GBP: 0, JPY: 0, AUD: 0 };
  res.json({ wallet });
});

app.get('/api/rates', (req, res) => {
  res.json({ rates: baseRates, timestamp: new Date().toISOString() });
});

// --- TRADING API ---
app.post('/api/trade/execute', authenticateToken, (req, res) => {
  const { fromCurrency, toCurrency, amount } = req.body; // amount is in 'fromCurrency'
  if (!fromCurrency || !toCurrency || !amount || amount <= 0) {
    return res.status(400).json({ error: 'Invalid trade parameters' });
  }

  const userWallet = wallets[req.user.username];
  if (!userWallet) return res.status(500).json({ error: 'Wallet not found' });

  if (userWallet[fromCurrency] === undefined || userWallet[toCurrency] === undefined) {
    return res.status(400).json({ error: 'Unsupported currency pair' });
  }

  if (userWallet[fromCurrency] < amount) {
    return res.status(400).json({ error: 'Insufficient funds' });
  }

  // Conversion logic (rates are base USD)
  const rateFrom = baseRates[fromCurrency];
  const rateTo = baseRates[toCurrency];
  
  // Calculate exchange rate
  const exchangeRate = parseFloat((rateTo / rateFrom).toFixed(6));
  const receivedAmount = parseFloat((amount * exchangeRate).toFixed(4));

  // Perform transfer
  userWallet[fromCurrency] = parseFloat((userWallet[fromCurrency] - amount).toFixed(4));
  userWallet[toCurrency] = parseFloat((userWallet[toCurrency] + receivedAmount).toFixed(4));

  // Create official Trade ticket (Receipt)
  const tradeTicket = {
    id: `TXN-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
    username: req.user.username,
    fromCurrency,
    toCurrency,
    amountSent: amount,
    amountReceived: receivedAmount,
    rate: exchangeRate,
    timestamp: new Date().toISOString()
  };

  trades.push(tradeTicket);

  res.json({
    message: 'Trade executed successfully',
    ticket: tradeTicket,
    wallet: userWallet
  });
});

app.get('/api/trade/history', authenticateToken, (req, res) => {
  const userTrades = trades.filter(t => t.username === req.user.username);
  res.json({ trades: userTrades.reverse() });
});

// --- SUPPORT TICKETS API ---
app.post('/api/tickets/create', authenticateToken, (req, res) => {
  const { subject, category, message, associatedTradeId } = req.body;
  if (!subject || !category || !message) {
    return res.status(400).json({ error: 'Subject, category, and message are required' });
  }

  const ticket = {
    id: `TCK-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
    username: req.user.username,
    subject,
    category,
    message,
    associatedTradeId: associatedTradeId || 'N/A',
    status: 'OPEN',
    createdAt: new Date().toISOString(),
    replies: []
  };

  tickets.push(ticket);

  // Auto-respond with helpful message shortly after (simulated admin response)
  setTimeout(() => {
    ticket.status = 'IN_PROGRESS';
    ticket.replies.push({
      sender: 'System Admin',
      message: `Thank you for your inquiry about "${subject}". Our specialist trading desk is reviewing your ticket and will verify any balances or transactions shortly.`,
      timestamp: new Date().toISOString()
    });
  }, 10000);

  res.status(201).json({ message: 'Support ticket submitted', ticket });
});

app.get('/api/tickets/list', authenticateToken, (req, res) => {
  const userTickets = tickets.filter(t => t.username === req.user.username);
  res.json({ tickets: userTickets.reverse() });
});

app.post('/api/tickets/:id/reply', authenticateToken, (req, res) => {
  const { id } = req.params;
  const { message } = req.body;
  const ticket = tickets.find(t => t.id === id && t.username === req.user.username);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

  ticket.replies.push({
    sender: 'Client',
    message,
    timestamp: new Date().toISOString()
  });

  res.json({ ticket });
});

// Catch-all to serve index.html for UI SPA routing
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Export the app for serverless deployments (like Vercel)
module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Foreign Trading System server running at http://localhost:${PORT}`);
  });
}
