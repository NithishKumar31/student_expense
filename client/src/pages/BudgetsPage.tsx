import React, { useState, useEffect } from 'react';
import {
  Plus,
  AlertTriangle,
  Trash2,
  Edit2,
  AlertCircle,
  X,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { Budget, Category } from '../types/index.js';
import { formatCurrency, getCategoryIcon } from '../utils/formatters.js';

export const BudgetsPage: React.FC = () => {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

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
  const categoryBudgets = budgets.filter((b) => b.categoryId || b.period !== 'MONTHLY');

  return (
    <div className="space-y-5 pb-12">
      {/* Carbon Hero Banner */}
      <div className="bg-carbon-card text-white p-6 rounded-3xl shadow-lg border border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 text-neutral-300">
            Daily, Weekly & Monthly Limits
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3">
            Spending Guardrails & Budgets
          </h2>
          <p className="text-xs text-neutral-300 mt-1">
            Monitor daily thresholds and category caps to keep your spending disciplined.
          </p>
        </div>

        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-xs rounded-full shadow-sm transition active:scale-95 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Set Budget Limit</span>
        </button>
      </div>

      {/* Overall Monthly Budget Card */}
      {overallMonthly && (
        <div className="surface-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-neutral-400">Primary Master Budget</span>
              <h3 className="text-xl font-bold text-neutral-950 dark:text-white mt-0.5">
                Overall Monthly Limit: {formatCurrency(overallMonthly.amount)}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-xs px-3 py-1 rounded-full font-semibold ${
                  overallMonthly.isExceeded
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                    : overallMonthly.isWarning
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-[#73767C] text-white'
                }`}
              >
                {overallMonthly.isExceeded
                  ? 'Exceeded Limit'
                  : overallMonthly.isWarning
                  ? 'Nearing Threshold'
                  : 'On Track'}
              </span>
              <button
                onClick={() => handleOpenModal(overallMonthly)}
                className="p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
              <span>Spent: {formatCurrency(overallMonthly.spent)}</span>
              <span>Remaining: {formatCurrency(overallMonthly.remaining)}</span>
            </div>
            <div className="w-full bg-neutral-100 dark:bg-neutral-800 h-2.5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  overallMonthly.isExceeded
                    ? 'bg-rose-500'
                    : overallMonthly.isWarning
                    ? 'bg-amber-500'
                    : 'bg-[#1F2125] dark:bg-white'
                }`}
                style={{ width: `${Math.min(100, overallMonthly.percentage)}%` }}
              />
            </div>
            <div className="text-right text-[11px] font-semibold text-neutral-500">
              {overallMonthly.percentage}% utilized
            </div>
          </div>
        </div>
      )}

      {/* Category & Period Budgets */}
      <div>
        <h3 className="font-semibold text-sm text-neutral-900 dark:text-white mb-3">
          Category & Period Limits
        </h3>

        {loading ? (
          <p className="text-center py-8 text-xs text-neutral-400">Loading budgets...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categoryBudgets.length === 0 ? (
              <div className="col-span-3 surface-card p-10 text-center text-xs text-neutral-400">
                No category or period limits configured yet. Click "Set Budget Limit" to create one.
              </div>
            ) : (
              categoryBudgets.map((b) => {
                const Icon = getCategoryIcon(b.category?.icon || 'Tag');

                return (
                  <div
                    key={b.id}
                    className="surface-card p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-[#1F2125] dark:bg-neutral-800 text-white flex items-center justify-center">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-sm text-neutral-900 dark:text-white">
                            {b.category?.name || 'Overall Budget'}
                          </h4>
                          <span className="text-[10px] text-neutral-400 uppercase font-medium">
                            {b.period} Limit
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenModal(b)}
                          className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(b.id)}
                          className="p-1.5 rounded-full text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-neutral-900 dark:text-white">
                          {formatCurrency(b.spent)} / {formatCurrency(b.amount)}
                        </span>
                        <span
                          className={`font-bold ${
                            b.isExceeded ? 'text-rose-600' : b.isWarning ? 'text-amber-600' : 'text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {b.percentage}%
                        </span>
                      </div>

                      <div className="w-full bg-neutral-100 dark:bg-neutral-800 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            b.isExceeded
                              ? 'bg-rose-500'
                              : b.isWarning
                              ? 'bg-amber-500'
                              : 'bg-[#1F2125] dark:bg-white'
                          }`}
                          style={{ width: `${Math.min(100, b.percentage)}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-neutral-400 pt-1">
                        <span>Remaining: {formatCurrency(b.remaining)}</span>
                        {b.isExceeded && (
                          <span className="text-rose-600 font-semibold flex items-center gap-1">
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
        )}
      </div>

      {/* Set Budget Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
                {editingBudget ? 'Edit Budget' : 'Set Spending Budget'}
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

            <form onSubmit={handleSaveBudget} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-neutral-500 mb-1">Budget Amount Limit (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 5000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl font-bold text-base"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Frequency Period</label>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value="DAILY">Daily Budget</option>
                    <option value="WEEKLY">Weekly Budget</option>
                    <option value="MONTHLY">Monthly Budget</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-neutral-500 mb-1">Category Scope</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value="">Overall Total Budget</option>
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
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
