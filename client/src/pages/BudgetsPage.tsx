import React, { useState, useEffect } from 'react';
import {
  PieChart as PieIcon,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Edit2,
  Calendar,
  AlertCircle,
  X,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { Budget, Category } from '../types/index.js';
import { formatCurrency, getCategoryIcon } from '../utils/formatters.js';

export const BudgetsPage: React.FC = () => {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [amount, setAmount] = useState('');
  const [period, setPeriod] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY'>('MONTHLY');
  const [categoryId, setCategoryId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchBudgets = async () => {
    try {
      setLoading(true);
      const [bRes, cRes] = await Promise.all([
        apiService.getBudgets(),
        apiService.getCategories(),
      ]);

      if (bRes.data?.success) setBudgets(bRes.data.budgets || []);
      if (cRes.data?.success) setCategories(cRes.data.categories || []);
    } catch (err) {
      console.error('Failed to load budgets:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBudgets();
  }, []);

  const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');

  const handleOpenModal = (b?: Budget) => {
    if (b) {
      setEditingBudget(b);
      setAmount(b.amount.toString());
      setPeriod(b.period);
      setCategoryId(b.categoryId || '');
    } else {
      setEditingBudget(null);
      setAmount('');
      setPeriod('MONTHLY');
      setCategoryId('');
    }
    setError(null);
    setIsModalOpen(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      setError('Please provide a valid budget limit.');
      return;
    }

    try {
      const payload = {
        amount: Number(amount),
        period,
        categoryId: categoryId || null,
      };

      if (editingBudget) {
        await apiService.updateBudget(editingBudget.id, payload);
      } else {
        await apiService.createBudget(payload);
      }

      setIsModalOpen(false);
      fetchBudgets();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save budget');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Remove this budget limit?')) return;
    try {
      await apiService.deleteBudget(id);
      fetchBudgets();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete budget');
    }
  };

  const overallMonthly = budgets.find((b) => b.period === 'MONTHLY' && !b.categoryId);
  const categoryBudgets = budgets.filter((b) => b.categoryId);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-teal-900 via-slate-900 to-emerald-950 text-white p-6 rounded-3xl shadow-xl">
        <div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-teal-950/60 border border-teal-600 text-teal-300">
            Daily, Weekly & Monthly Limits
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            Spending Guardrails & Budgets
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Proactively monitor daily thresholds and category caps to keep your spending disciplined.
          </p>
        </div>

        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg transition active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Set Budget Limit</span>
        </button>
      </div>

      {/* Main Budget Status Overview */}
      {overallMonthly && (
        <div className="p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Primary Master Budget
              </span>
              <h3 className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                Overall Monthly Limit: {formatCurrency(overallMonthly.amount)}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-xs px-3 py-1 rounded-full font-bold ${
                  overallMonthly.isExceeded
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                    : overallMonthly.isWarning
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                }`}
              >
                {overallMonthly.isExceeded
                  ? 'Exceeded Limit!'
                  : overallMonthly.isWarning
                  ? 'Warning: Nearing Threshold'
                  : 'On Track'}
              </span>
              <button
                onClick={() => handleOpenModal(overallMonthly)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Spent: {formatCurrency(overallMonthly.spent)}</span>
              <span>Remaining: {formatCurrency(overallMonthly.remaining)}</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-3 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  overallMonthly.isExceeded
                    ? 'bg-rose-500'
                    : overallMonthly.isWarning
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, overallMonthly.percentage)}%` }}
              />
            </div>
            <div className="text-right text-[11px] font-bold text-slate-600 dark:text-slate-400">
              {overallMonthly.percentage}% utilized
            </div>
          </div>
        </div>
      )}

      {/* Category Budgets Grid */}
      <div>
        <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-3">
          Category-Specific Spending Limits
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categoryBudgets.length === 0 ? (
            <div className="col-span-3 p-8 bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-400">
              No category limits configured. Set limits for Food, Shopping, or Travel to curb impulse spending.
            </div>
          ) : (
            categoryBudgets.map((b) => {
              const Icon = getCategoryIcon(b.category?.icon || 'Tag');

              return (
                <div
                  key={b.id}
                  className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-bold"
                        style={{ backgroundColor: b.category?.color || '#10b981' }}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                          {b.category?.name || 'General'}
                        </h4>
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">
                          {b.period} Limit
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenModal(b)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(b.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatCurrency(b.spent)} / {formatCurrency(b.amount)}
                      </span>
                      <span
                        className={`font-bold ${
                          b.isExceeded
                            ? 'text-rose-600'
                            : b.isWarning
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {b.percentage}%
                      </span>
                    </div>

                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          b.isExceeded
                            ? 'bg-rose-500'
                            : b.isWarning
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, b.percentage)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                      <span>Remaining: {formatCurrency(b.remaining)}</span>
                      {b.isExceeded && (
                        <span className="text-rose-600 font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Exceeded
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Set Budget Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {editingBudget ? 'Edit Budget' : 'Set Spending Budget'}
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

            <form onSubmit={handleSaveBudget} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Budget Amount Limit (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 5000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-base text-emerald-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Frequency Period
                  </label>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="DAILY">Daily Budget</option>
                    <option value="WEEKLY">Weekly Budget</option>
                    <option value="MONTHLY">Monthly Budget</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Category Scope
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="">Overall Total Budget</option>
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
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
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-md transition"
                >
                  Save Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
