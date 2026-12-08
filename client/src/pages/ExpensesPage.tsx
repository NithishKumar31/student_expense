import React, { useState, useEffect } from 'react';
import {
  Plus,
  Mic,
  Sparkles,
  Trash2,
  Edit2,
  AlertCircle,
  X,
  TrendingDown,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { Transaction, Account, Category } from '../types/index.js';
import { formatCurrency, formatDate, getCategoryIcon } from '../utils/formatters.js';
import { useOutletContext } from 'react-router-dom';

export const ExpensesPage: React.FC = () => {
  const { onOpenVoiceModal } = useOutletContext<{ onOpenVoiceModal: () => void }>();

  const [expenses, setExpenses] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedNecessity, setSelectedNecessity] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Transaction | null>(null);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().substring(0, 10));
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [isNecessary, setIsNecessary] = useState(true);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [smartTip, setSmartTip] = useState<string | null>(null);

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const params: any = { type: 'EXPENSE', limit: 100 };
      if (selectedCategory) params.categoryId = selectedCategory;
      if (selectedNecessity) params.isNecessary = selectedNecessity;

      const [txRes, accRes, catRes] = await Promise.all([
        apiService.getTransactions(params),
        apiService.getAccounts(),
        apiService.getCategories(),
      ]);

      if (txRes.data?.success) setExpenses(txRes.data.transactions || []);
      if (accRes.data?.success) setAccounts(accRes.data.accounts || []);
      if (catRes.data?.success) setCategories(catRes.data.categories || []);
    } catch (err) {
      console.error('Failed to fetch expenses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [selectedCategory, selectedNecessity]);

  const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');
  const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);
  const necessaryTotal = expenses.filter((t) => t.isNecessary).reduce((s, t) => s + t.amount, 0);
  const unnecessaryTotal = expenses.filter((t) => !t.isNecessary).reduce((s, t) => s + t.amount, 0);

  const handleOpenModal = (tx?: Transaction) => {
    if (tx) {
      setEditingExpense(tx);
      setAmount(tx.amount.toString());
      setCategoryId(tx.categoryId || '');
      setAccountId(tx.accountId);
      setDate(tx.date.substring(0, 10));
      setDescription(tx.description);
      setPaymentMethod(tx.paymentMethod);
      setIsNecessary(tx.isNecessary);
      setNotes(tx.notes || '');
    } else {
      setEditingExpense(null);
      setAmount('');
      setCategoryId(expenseCategories[0]?.id || '');
      setAccountId(accounts.find((a) => a.isDefault)?.id || (accounts[0]?.id || ''));
      setDate(new Date().toISOString().substring(0, 10));
      setDescription('');
      setPaymentMethod('CASH');
      setIsNecessary(true);
      setNotes('');
    }
    setError(null);
    setIsModalOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      setError('Please provide a valid amount.');
      return;
    }
    if (!accountId) {
      setError('Please select an account.');
      return;
    }

    try {
      const payload = {
        accountId,
        categoryId: categoryId || null,
        type: 'EXPENSE',
        amount: Number(amount),
        date: new Date(date).toISOString(),
        description: description || 'Expense',
        paymentMethod,
        isNecessary,
        notes: notes || null,
      };

      let res;
      if (editingExpense) {
        res = await apiService.updateTransaction(editingExpense.id, payload);
      } else {
        res = await apiService.createTransaction(payload);
      }

      if (res.data?.smartSuggestion) setSmartTip(res.data.smartSuggestion);
      setIsModalOpen(false);
      fetchExpenses();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save expense');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this expense? The deducted amount will be returned to the account balance.')) {
      return;
    }
    try {
      await apiService.deleteTransaction(id);
      fetchExpenses();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete expense');
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Carbon Hero Banner */}
      <div className="bg-carbon-card text-white p-6 rounded-3xl shadow-lg border border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 text-neutral-300">
            Outflow & Necessary vs Unnecessary
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3">
            {formatCurrency(totalExpense)}
          </h2>
          <p className="text-xs text-neutral-300 mt-1 flex items-center gap-1.5">
            <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
            <span>Categorize and keep discretionary spending under control</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenVoiceModal}
            className="flex items-center gap-1.5 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-medium text-xs rounded-full transition"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Voice Entry</span>
          </button>
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-xs rounded-full shadow-sm transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Constructive Smart Tip Alert */}
      {smartTip && (
        <div className="surface-card p-4 border-amber-300 dark:border-amber-800 flex items-start justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
            <div>
              <p className="font-semibold text-neutral-900 dark:text-white">Smart Spending Feedback</p>
              <p className="mt-0.5 text-neutral-600 dark:text-neutral-300 leading-relaxed">{smartTip}</p>
            </div>
          </div>
          <button onClick={() => setSmartTip(null)} className="p-1 text-neutral-400 hover:text-neutral-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Breakdown Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card p-5">
          <span className="text-xs font-medium text-neutral-500">Total Recorded Outflow</span>
          <p className="text-2xl font-bold text-neutral-950 dark:text-white mt-2">
            {formatCurrency(totalExpense)}
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Essential / Necessary</span>
            <span className="text-emerald-600 font-semibold">
              {totalExpense > 0 ? Math.round((necessaryTotal / totalExpense) * 100) : 0}%
            </span>
          </div>
          <p className="text-2xl font-bold text-neutral-950 dark:text-white mt-2">
            {formatCurrency(necessaryTotal)}
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Discretionary / Unnecessary</span>
            <span className="text-amber-600 font-semibold">
              {totalExpense > 0 ? Math.round((unnecessaryTotal / totalExpense) * 100) : 0}%
            </span>
          </div>
          <p className="text-2xl font-bold text-neutral-950 dark:text-white mt-2">
            {formatCurrency(unnecessaryTotal)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-4 py-2 bg-white dark:bg-[#17181C] border border-neutral-200 dark:border-neutral-800 rounded-full shadow-sm"
        >
          <option value="">All Categories</option>
          {expenseCategories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          value={selectedNecessity}
          onChange={(e) => setSelectedNecessity(e.target.value)}
          className="px-4 py-2 bg-white dark:bg-[#17181C] border border-neutral-200 dark:border-neutral-800 rounded-full shadow-sm"
        >
          <option value="">All Classifications</option>
          <option value="true">Necessary Only</option>
          <option value="false">Unnecessary / Discretionary</option>
        </select>
      </div>

      {/* Expense Table */}
      <div className="surface-card p-6 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-100 dark:border-neutral-800 text-neutral-400 font-medium">
                <th className="py-3 px-3 font-medium">Date</th>
                <th className="py-3 px-3 font-medium">Description</th>
                <th className="py-3 px-3 font-medium">Category</th>
                <th className="py-3 px-3 font-medium">Account</th>
                <th className="py-3 px-3 font-medium">Classification</th>
                <th className="py-3 px-3 font-medium text-right">Amount</th>
                <th className="py-3 px-3 font-medium text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-400">Loading expenses...</td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-400">No expense records found.</td>
                </tr>
              ) : (
                expenses.map((exp) => {
                  const Icon = getCategoryIcon(exp.category?.icon || 'Tag');
                  return (
                    <tr key={exp.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition">
                      <td className="py-3.5 px-3 text-neutral-500 whitespace-nowrap">{formatDate(exp.date)}</td>
                      <td className="py-3.5 px-3 font-semibold text-neutral-900 dark:text-white">{exp.description}</td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium">
                          <Icon className="w-3 h-3" />
                          <span>{exp.category?.name || 'Expense'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-neutral-600 dark:text-neutral-400">{exp.account?.name || 'Account'}</td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                            exp.isNecessary
                              ? 'bg-neutral-200/80 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {exp.isNecessary ? 'Necessary' : 'Discretionary'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-sm text-neutral-900 dark:text-white whitespace-nowrap">
                        -{formatCurrency(exp.amount)}
                      </td>
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleOpenModal(exp)}
                            className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(exp.id)}
                            className="p-1.5 rounded-full text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
                {editingExpense ? 'Edit Expense' : 'Log New Expense'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-full text-neutral-400 hover:text-neutral-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-2xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSaveExpense} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-neutral-500 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 150"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl font-bold text-base"
                />
              </div>

              <div>
                <label className="block font-medium text-neutral-500 mb-1">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-neutral-500 mb-1">Paid From Account</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (₹{a.balance.toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="NET_BANKING">Net Banking</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-neutral-500 mb-1">Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lunch with friends"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-[#F3F4F6] dark:bg-neutral-800 rounded-xl">
                <span className="font-medium text-neutral-700 dark:text-neutral-300">Classification</span>
                <div className="flex gap-1 bg-neutral-200 dark:bg-neutral-700 p-0.5 rounded-full">
                  <button
                    type="button"
                    onClick={() => setIsNecessary(true)}
                    className={`px-3 py-1 rounded-full font-semibold transition ${
                      isNecessary ? 'bg-[#1F2125] text-white shadow-sm' : 'text-neutral-500'
                    }`}
                  >
                    Necessary
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsNecessary(false)}
                    className={`px-3 py-1 rounded-full font-semibold transition ${
                      !isNecessary ? 'bg-[#1F2125] text-white shadow-sm' : 'text-neutral-500'
                    }`}
                  >
                    Unnecessary
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white font-semibold rounded-full shadow-sm transition"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
