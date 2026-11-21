import React, { useState, useEffect } from 'react';
import {
  TrendingDown,
  Plus,
  Mic,
  ShieldAlert,
  Sparkles,
  Trash2,
  Edit2,
  Filter,
  CheckCircle2,
  AlertCircle,
  X,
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

  // Filters
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedNecessity, setSelectedNecessity] = useState('');

  // Add / Edit Modal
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

      if (res.data?.smartSuggestion) {
        setSmartTip(res.data.smartSuggestion);
      }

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
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-rose-900 via-pink-900 to-slate-900 text-white p-6 rounded-3xl shadow-xl">
        <div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-950/60 border border-rose-600 text-rose-300">
            Outflow & Necessary vs Unnecessary
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            Total Spent: {formatCurrency(totalExpense)}
          </h1>
          <p className="text-xs text-rose-100 mt-1">
            Categorize, analyze, and keep unnecessary spends under complete control.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenVoiceModal}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-lg transition active:scale-95"
          >
            <Mic className="w-4 h-4 animate-pulse" />
            <span>Voice Entry</span>
          </button>
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Constructive Smart Tip Alert */}
      {smartTip && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl flex items-start justify-between gap-3 text-amber-800 dark:text-amber-300 text-xs animate-slideDown">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
            <div>
              <p className="font-bold">Smart Spending Feedback</p>
              <p className="mt-0.5 leading-relaxed">{smartTip}</p>
            </div>
          </div>
          <button
            onClick={() => setSmartTip(null)}
            className="p-1 text-amber-400 hover:text-amber-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Breakdown Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs text-slate-500">Total Recorded Outflow</span>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {formatCurrency(totalExpense)}
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-500/20 dark:border-emerald-500/20 shadow-sm">
          <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
            <span>Essential / Necessary</span>
            <span>{totalExpense > 0 ? Math.round((necessaryTotal / totalExpense) * 100) : 0}%</span>
          </div>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {formatCurrency(necessaryTotal)}
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-amber-500/20 dark:border-amber-500/20 shadow-sm">
          <div className="flex items-center justify-between text-xs text-amber-600 dark:text-amber-400 font-semibold">
            <span>Discretionary / Unnecessary</span>
            <span>{totalExpense > 0 ? Math.round((unnecessaryTotal / totalExpense) * 100) : 0}%</span>
          </div>
          <p className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {formatCurrency(unnecessaryTotal)}
          </p>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
        >
          <option value="">All Categories</option>
          {expenseCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={selectedNecessity}
          onChange={(e) => setSelectedNecessity(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
        >
          <option value="">All Classifications</option>
          <option value="true">Necessary Only</option>
          <option value="false">Unnecessary / Discretionary</option>
        </select>
      </div>

      {/* Expense Table */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-500 text-[10px] font-semibold uppercase">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Classification</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading expenses...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No expense records found.
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => {
                  const Icon = getCategoryIcon(exp.category?.icon || 'Tag');
                  return (
                    <tr
                      key={exp.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatDate(exp.date)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {exp.description}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          <Icon className="w-3 h-3" />
                          <span>{exp.category?.name || 'Expense'}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {exp.account?.name || 'Account'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            exp.isNecessary
                              ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                              : 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {exp.isNecessary ? 'Necessary' : 'Discretionary'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-sm text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        -{formatCurrency(exp.amount)}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleOpenModal(exp)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(exp.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {editingExpense ? 'Edit Expense' : 'Log New Expense'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSaveExpense} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 150"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-rose-600 text-base"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Paid From Account
                </label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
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
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="NET_BANKING">Net Banking</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lunch with friends"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              {/* Classification */}
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Spending Classification
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setIsNecessary(true)}
                    className={`px-3 py-1 rounded-lg font-semibold transition ${
                      isNecessary ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400'
                    }`}
                  >
                    Necessary
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsNecessary(false)}
                    className={`px-3 py-1 rounded-lg font-semibold transition ${
                      !isNecessary ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400'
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
                  className="px-4 py-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl shadow-md transition"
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
