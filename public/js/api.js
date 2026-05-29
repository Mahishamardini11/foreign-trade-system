const API_BASE = '/api';

const ApiService = {
  getToken() {
    return localStorage.getItem('auth_token');
  },

  setToken(token) {
    localStorage.setItem('auth_token', token);
  },

  clearToken() {
    localStorage.removeItem('auth_token');
  },

  async request(endpoint, options = {}) {
    const token = this.getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers,
    };

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, config);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong');
      }
      return data;
    } catch (err) {
      console.error(`API Error on ${endpoint}:`, err.message);
      throw err;
    }
  },

  async register(username, password) {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    if (data.token) this.setToken(data.token);
    return data;
  },

  async login(username, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    if (data.token) this.setToken(data.token);
    return data;
  },

  async getProfile() {
    return this.request('/user/profile');
  },

  async getWallet() {
    return this.request('/user/wallet');
  },

  async getRates() {
    // No auth required for rates usually, but handled by proxy/server
    const response = await fetch(`${API_BASE}/rates`);
    return response.json();
  },

  async executeTrade(fromCurrency, toCurrency, amount) {
    return this.request('/trade/execute', {
      method: 'POST',
      body: JSON.stringify({ fromCurrency, toCurrency, amount })
    });
  },

  async getTradeHistory() {
    return this.request('/trade/history');
  },

  async createSupportTicket(subject, category, message, associatedTradeId) {
    return this.request('/tickets/create', {
      method: 'POST',
      body: JSON.stringify({ subject, category, message, associatedTradeId })
    });
  },

  async getSupportTickets() {
    return this.request('/tickets/list');
  },

  async replyToTicket(id, message) {
    return this.request(`/tickets/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message })
    });
  }
};
