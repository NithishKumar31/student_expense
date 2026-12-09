import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('smartspend_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('smartspend_token');
      localStorage.removeItem('smartspend_user');
      if (!window.location.hash.includes('/auth')) {
        window.location.hash = '#/auth';
      }
    }
    return Promise.reject(error);
  }
);

export const apiService = {
  // Auth
  signup: (data: any) => api.post('/auth/signup', data),
  login: (data: any) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  resetPassword: (data: any) => api.post('/auth/reset-password', data),
  updatePreferences: (data: any) => api.patch('/auth/preferences', data),

  // Accounts
  getAccounts: () => api.get('/accounts'),
  createAccount: (data: any) => api.post('/accounts', data),
  updateAccount: (id: string, data: any) => api.put(`/accounts/${id}`, data),
  deleteAccount: (id: string) => api.delete(`/accounts/${id}`),
  transfer: (data: any) => api.post('/accounts/transfer', data),
  getAccountHistory: (id: string) => api.get(`/accounts/${id}/history`),

  // Categories
  getCategories: () => api.get('/categories'),
  createCategory: (data: any) => api.post('/categories', data),
  updateCategory: (id: string, data: any) => api.put(`/categories/${id}`, data),
  deleteCategory: (id: string) => api.delete(`/categories/${id}`),

  // Transactions
  getTransactions: (params?: any) => api.get('/transactions', { params }),
  createTransaction: (data: any) => api.post('/transactions', data),
  updateTransaction: (id: string, data: any) => api.put(`/transactions/${id}`, data),
  deleteTransaction: (id: string) => api.delete(`/transactions/${id}`),
  parseVoice: (text: string) => api.post('/transactions/parse-voice', { text }),

  // Dashboard
  getDashboardData: () => api.get('/dashboard'),

  // Budgets
  getBudgets: () => api.get('/budgets'),
  createBudget: (data: any) => api.post('/budgets', data),
  updateBudget: (id: string, data: any) => api.put(`/budgets/${id}`, data),
  deleteBudget: (id: string) => api.delete(`/budgets/${id}`),

  // Savings Goals
  getSavingsGoals: () => api.get('/savings-goals'),
  createSavingsGoal: (data: any) => api.post('/savings-goals', data),
  updateSavingsGoal: (id: string, data: any) => api.put(`/savings-goals/${id}`, data),
  contributeToGoal: (id: string, data: any) => api.post(`/savings-goals/${id}/contribute`, data),
  deleteSavingsGoal: (id: string) => api.delete(`/savings-goals/${id}`),

  // Recurring
  getRecurring: () => api.get('/recurring'),
  createRecurring: (data: any) => api.post('/recurring', data),
  updateRecurring: (id: string, data: any) => api.put(`/recurring/${id}`, data),
  deleteRecurring: (id: string) => api.delete(`/recurring/${id}`),
  processRecurring: (id: string) => api.post(`/recurring/${id}/process`),

  // AI Assistant
  getAiInsights: () => api.get('/ai/insights'),
  askAiAssistant: (message: string) => api.post('/ai/chat', { message }),

  // Reports
  getReports: (params?: any) => api.get('/reports', { params }),
  getExcelExportUrl: () => `${API_BASE_URL}/reports/export/excel`,
  getPdfExportUrl: () => `${API_BASE_URL}/reports/export/pdf`,

  // Challenges
  getChallenges: () => api.get('/challenges'),
  startChallenge: (type: 'SEVEN_DAYS' | 'THIRTY_DAYS') => api.post('/challenges/start', { type }),
  cancelChallenge: (id: string) => api.delete(`/challenges/${id}`),

  // Backup
  getBackupExportUrl: () => `${API_BASE_URL}/backup/export`,
  restoreBackup: (data: any) => api.post('/backup/restore', data),
  getBackupRecords: () => api.get('/backup/records'),

  // Notifications
  getNotifications: () => api.get('/notifications'),
  markNotificationRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: () => api.post('/notifications/mark-all-read'),
  clearNotifications: () => api.delete('/notifications'),
};

export default api;
