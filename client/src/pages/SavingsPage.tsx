import React, { useState, useEffect } from 'react';
import {
  Target,
  Plus,
  PiggyBank,
  CheckCircle2,
  Calendar,
  Sparkles,
  Trash2,
  Edit2,
  ArrowRight,
  AlertCircle,
  X,
  Award,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { apiService } from '../services/api.js';
import { SavingsGoal, Account } from '../types/index.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';

export const SavingsPage: React.FC = () => {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  // Goal Modal (Create / Edit)
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [goalCategory, setGoalCategory] = useState('');
  const [goalError, setGoalError] = useState<string | null>(null);

  // Contribution Modal
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<SavingsGoal | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribAccountId, setContribAccountId] = useState('');
  const [contribError, setContribError] = useState<string | null>(null);

  const fetchGoals = async () => {
    try {
      setLoading(true);
      const [gRes, aRes] = await Promise.all([
        apiService.getSavingsGoals(),
        apiService.getAccounts(),
      ]);

      if (gRes.data?.success) setGoals(gRes.data.goals || []);
      if (aRes.data?.success) setAccounts(aRes.data.accounts || []);
    } catch (err) {
      console.error('Failed to load savings goals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
  const overallPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

  const handleOpenGoalModal = (g?: SavingsGoal) => {
    if (g) {
      setEditingGoal(g);
      setGoalName(g.name);
      setTargetAmount(g.targetAmount.toString());
      setCurrentAmount(g.currentAmount.toString());
      setTargetDate(g.targetDate.substring(0, 10));
      setGoalCategory(g.category || '');
    } else {
      setEditingGoal(null);
      setGoalName('');
      setTargetAmount('');
      setCurrentAmount('0');
      const d = new Date();
      d.setMonth(d.getMonth() + 6);
      setTargetDate(d.toISOString().substring(0, 10));
      setGoalCategory('General');
    }
    setGoalError(null);
    setIsGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalName.trim() || !targetAmount || Number(targetAmount) <= 0) {
      setGoalError('Please provide a valid goal name and target amount.');
      return;
    }

    try {
      const payload = {
        name: goalName.trim(),
        targetAmount: Number(targetAmount),
        currentAmount: Number(currentAmount) || 0,
        targetDate: new Date(targetDate).toISOString(),
        category: goalCategory || undefined,
      };

      if (editingGoal) {
        await apiService.updateSavingsGoal(editingGoal.id, payload);
      } else {
        await apiService.createSavingsGoal(payload);
      }

      setIsGoalModalOpen(false);
      fetchGoals();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      setGoalError(err.response?.data?.message || 'Failed to save savings goal');
    }
  };

  const handleOpenContribute = (g: SavingsGoal) => {
    setSelectedGoal(g);
    setContribAmount('');
    setContribAccountId(accounts[0]?.id || '');
    setContribError(null);
    setIsContributeModalOpen(true);
  };

  const handleExecuteContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoal) return;

    if (!contribAmount || Number(contribAmount) <= 0) {
      setContribError('Please enter a valid deposit amount.');
      return;
    }

    try {
      const res = await apiService.contributeToGoal(selectedGoal.id, {
        amount: Number(contribAmount),
        accountId: contribAccountId || undefined,
      });

      if (res.data?.success) {
        if (res.data?.isCompleted) {
          // Trigger confetti!
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
          });
        }
        setIsContributeModalOpen(false);
        fetchGoals();
        window.dispatchEvent(new CustomEvent('smartspend_refresh'));
      }
    } catch (err: any) {
      setContribError(err.response?.data?.message || 'Failed to deposit savings');
    }
  };

  const handleDeleteGoal = async (id: string) => {
    if (!window.confirm('Delete this savings goal?')) return;
    try {
      await apiService.deleteSavingsGoal(id);
      fetchGoals();
      window.dispatchEvent(new CustomEvent('smartspend_refresh'));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete goal');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-purple-900 via-indigo-950 to-slate-900 text-white p-6 rounded-3xl shadow-xl">
        <div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-950/60 border border-purple-600 text-purple-300">
            Target Milestones & Savings Goals
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            Total Saved: {formatCurrency(totalSaved)} / {formatCurrency(totalTarget)}
          </h1>
          <p className="text-xs text-purple-200 mt-1">
            Build discipline for dream purchases, emergency funds, or travel trips.
          </p>
        </div>

        <button
          onClick={() => handleOpenGoalModal()}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg transition active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Savings Goal</span>
        </button>
      </div>

      {/* Overall Progress Bar */}
      <div className="p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
          <span>Overall Target Progress</span>
          <span className="text-purple-600 dark:text-purple-400">{overallPct}% Achieved</span>
        </div>
        <div className="w-full bg-slate-100 dark:bg-slate-800 h-3 rounded-full overflow-hidden">
          <div
            className="bg-gradient-to-r from-purple-500 to-indigo-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, overallPct)}%` }}
          />
        </div>
      </div>

      {/* Goals Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <p className="col-span-3 text-center py-10 text-slate-400">Loading goals...</p>
        ) : goals.length === 0 ? (
          <div className="col-span-3 p-10 bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-400">
            No savings goals created yet. Set your first financial milestone!
          </div>
        ) : (
          goals.map((goal) => {
            return (
              <div
                key={goal.id}
                className="p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4 relative overflow-hidden"
              >
                {goal.isCompleted && (
                  <div className="absolute top-3 right-3 flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                    <Award className="w-3 h-3" />
                    <span>Completed!</span>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                        {goal.category || 'General'}
                      </span>
                      <h4 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                        {goal.name}
                      </h4>
                    </div>

                    {!goal.isCompleted && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenGoalModal(goal)}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteGoal(goal.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                      <span>{formatCurrency(goal.currentAmount)}</span>
                      <span>Target: {formatCurrency(goal.targetAmount)}</span>
                    </div>

                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          goal.isCompleted ? 'bg-emerald-500' : 'bg-purple-600'
                        }`}
                        style={{ width: `${Math.min(100, goal.percentage)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                      <span>{goal.percentage}% saved</span>
                      <span>Target: {formatDate(goal.targetDate)}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => handleOpenContribute(goal)}
                    disabled={goal.isCompleted}
                    className="w-full py-2 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/60 disabled:opacity-50 text-purple-700 dark:text-purple-300 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{goal.isCompleted ? 'Goal Achieved' : 'Deposit Funds'}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Goal Add / Edit Modal */}
      {isGoalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {editingGoal ? 'Edit Savings Goal' : 'Create New Savings Goal'}
              </h3>
              <button
                onClick={() => setIsGoalModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {goalError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{goalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveGoal} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Goal Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. New Laptop, Goa Vacation, Emergency Buffer"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Target Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="e.g. 50000"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Already Saved (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    required
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Category Tag
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Gadgets, Travel"
                    value={goalCategory}
                    onChange={(e) => setGoalCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsGoalModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl shadow-md transition"
                >
                  Save Goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contribution Deposit Modal */}
      {isContributeModalOpen && selectedGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Deposit to Goal</h3>
                <p className="text-xs text-purple-600 dark:text-purple-400 font-medium">
                  {selectedGoal.name}
                </p>
              </div>
              <button
                onClick={() => setIsContributeModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {contribError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{contribError}</span>
              </div>
            )}

            <form onSubmit={handleExecuteContribute} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Contribution Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 2000"
                  value={contribAmount}
                  onChange={(e) => setContribAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-purple-600 text-base"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Fund From Account (Optional deduction)
                </label>
                <select
                  value={contribAccountId}
                  onChange={(e) => setContribAccountId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  <option value="">Do not deduct from an account (Standalone record)</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (₹{a.balance.toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsContributeModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl shadow-md transition"
                >
                  Deposit Now
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
