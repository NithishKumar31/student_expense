import React, { useState, useEffect } from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Calendar,
  PieChart as PieIcon,
  PiggyBank,
  Sparkles,
  ArrowRight,
  Plus,
  ArrowLeftRight,
  ShieldAlert,
  Target,
  Sliders,
  CheckCircle2,
  Clock,
  ChevronRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  Legend,
} from 'recharts';
import { apiService } from '../services/api.js';
import { formatCurrency, formatDate, getCategoryIcon } from '../utils/formatters.js';
import { useNavigate } from 'react-router-dom';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<any>(null);
  const [challenges, setChallenges] = useState<any[]>([]);

  // Customizable widget toggles
  const [widgets, setWidgets] = useState({
    metrics: true,
    charts: true,
    categories: true,
    recent: true,
    savings: true,
    challenge: true,
  });
  const [showWidgetSettings, setShowWidgetSettings] = useState(false);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const [dashRes, chalRes] = await Promise.all([
        apiService.getDashboardData(),
        apiService.getChallenges(),
      ]);
      if (dashRes.data?.success) {
        setData(dashRes.data.data);
      }
      if (chalRes.data?.success) {
        setChallenges(chalRes.data.history || []);
      }
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    const handleRefresh = () => fetchDashboard();
    window.addEventListener('smartspend_refresh', handleRefresh);
    return () => window.removeEventListener('smartspend_refresh', handleRefresh);
  }, []);

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500">Loading your financial dashboard...</p>
      </div>
    );
  }

  const metrics = data?.metrics || {};
  const activeChallenge = challenges.find((c) => c.status === 'IN_PROGRESS');

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Banner & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white p-6 rounded-3xl shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 -mt-10 -mr-10 w-60 h-60 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <span className="text-[11px] font-semibold tracking-wider text-emerald-400 uppercase bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-800">
            Financial Health Overview
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2 tracking-tight">
            Total Balance: {formatCurrency(metrics.totalBalance || 0)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
            {metrics.remainingBudget > 0
              ? `You have ${formatCurrency(metrics.remainingBudget)} remaining in your monthly budget.`
              : 'Keep track of all your cash, bank, and savings accounts effortlessly.'}
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/expenses')}
            className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm rounded-2xl shadow-lg transition transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <TrendingDown className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
          <button
            onClick={() => navigate('/income')}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-2xl shadow-lg transition transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <TrendingUp className="w-4 h-4" />
            <span>Add Income</span>
          </button>
          <button
            onClick={() => setShowWidgetSettings(!showWidgetSettings)}
            className="p-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white rounded-2xl transition"
            title="Customize Widgets"
          >
            <Sliders className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Widget Customizer drawer */}
      {showWidgetSettings && (
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Customize Dashboard Cards:
          </span>
          {Object.keys(widgets).map((key) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer capitalize">
              <input
                type="checkbox"
                checked={(widgets as any)[key]}
                onChange={() => setWidgets((prev: any) => ({ ...prev, [key]: !prev[key] }))}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-slate-600 dark:text-slate-400">{key}</span>
            </label>
          ))}
        </div>
      )}

      {/* Key Metric Cards */}
      {widgets.metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Income */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
              <span>This Month Income</span>
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-2">
              {formatCurrency(metrics.monthlyIncome || 0)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Total Recorded: {formatCurrency(metrics.totalIncome || 0)}
            </p>
          </div>

          {/* Monthly Expenses */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
              <span>This Month Expenses</span>
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-2">
              {formatCurrency(metrics.monthlyExpenses || 0)}
            </p>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1">
              <span>Today: {formatCurrency(metrics.todayExpenses || 0)}</span>
              <span>•</span>
              <span>Week: {formatCurrency(metrics.weeklyExpenses || 0)}</span>
            </div>
          </div>

          {/* Total Savings */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
              <span>Dedicated Savings</span>
              <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
                <PiggyBank className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-2">
              {formatCurrency(metrics.totalSavings || 0)}
            </p>
            <p className="text-[11px] text-purple-600 dark:text-purple-400 mt-1 font-medium">
              Across Savings accounts & goals
            </p>
          </div>

          {/* Budget Utilization & Highest Category */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
              <span>Budget Burn Rate</span>
              <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <PieIcon className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                {metrics.budgetUtilization || 0}%
              </span>
              <span className="text-xs text-slate-400">
                of {formatCurrency(metrics.totalMonthlyBudgetLimit || 0)}
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  metrics.budgetUtilization >= 100
                    ? 'bg-rose-500'
                    : metrics.budgetUtilization >= 85
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, metrics.budgetUtilization || 0)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* No-Spend Challenge mini-tracker */}
      {widgets.challenge && activeChallenge && (
        <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 border border-emerald-500/20 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-base shadow-sm">
              🏆
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  Active {activeChallenge.type === 'SEVEN_DAYS' ? '7-Day' : '30-Day'} No-Spend Challenge
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-semibold">
                  Day {activeChallenge.daysCompleted} of {activeChallenge.targetDays}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Zero unnecessary expenses logged so far. Keep the momentum going!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="w-full sm:w-36 bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
              <div
                className="bg-emerald-600 h-full rounded-full transition-all"
                style={{ width: `${activeChallenge.progressPercent}%` }}
              />
            </div>
            <button
              onClick={() => navigate('/settings')}
              className="px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
            >
              Details →
            </button>
          </div>
        </div>
      )}

      {/* Interactive Charts Section */}
      {widgets.charts && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Monthly Trend (Income vs Expenses) */}
          <div className="lg:col-span-2 p-5 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Income vs Expenses
                </h3>
                <p className="text-xs text-slate-400">Monthly financial cashflow trend</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Last 6 Months
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.monthlyTrend || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val: any) => [formatCurrency(Number(val)), '']}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderRadius: '12px',
                      border: '1px solid #1e293b',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Daily Spending Trend (Last 7 Days) */}
          <div className="p-5 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">
                    Daily Velocity
                  </h3>
                  <p className="text-xs text-slate-400">Spending over the past 7 days</p>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400">
                  Daily
                </span>
              </div>

              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.dailySpending || []} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(val: any) => [formatCurrency(Number(val)), 'Expenses']}
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderRadius: '12px',
                        border: '1px solid #1e293b',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="expense" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>Today's spend:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {formatCurrency(metrics.todayExpenses || 0)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Category Breakdown & Spending Distribution */}
      {widgets.categories && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Pie Chart */}
          <div className="p-5 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-2">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Category Distribution
              </h3>
              <span className="text-[11px] text-slate-400">This Month</span>
            </div>

            <div className="h-56 w-full flex items-center justify-center">
              {data?.categoryBreakdown?.length === 0 ? (
                <p className="text-xs text-slate-400">No expenses recorded this month</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data?.categoryBreakdown || []}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {(data?.categoryBreakdown || []).map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={entry.color || '#10b981'} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any) => [formatCurrency(Number(val)), 'Amount']}
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderRadius: '12px',
                        border: '1px solid #1e293b',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Highest Spending Category Highlight */}
            {metrics.highestSpendingCategory && (
              <div className="w-full mt-2 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl flex items-center justify-between text-xs">
                <span className="text-slate-500">Highest Category:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {metrics.highestSpendingCategory.name} ({formatCurrency(metrics.highestSpendingCategory.amount)})
                </span>
              </div>
            )}
          </div>

          {/* Category List with Bars */}
          <div className="lg:col-span-2 p-5 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Top Spending Categories
                </h3>
                <p className="text-xs text-slate-400">Breakdown of this month's expenditure</p>
              </div>
              <button
                onClick={() => navigate('/budgets')}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                <span>Category Budgets</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-4">
              {data?.categoryBreakdown?.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No expenses recorded yet.</p>
              ) : (
                data?.categoryBreakdown?.slice(0, 5).map((cat: any) => {
                  const Icon = getCategoryIcon(cat.icon);
                  return (
                    <div key={cat.categoryId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-white"
                            style={{ backgroundColor: cat.color }}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {cat.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {formatCurrency(cat.amount)}
                          </span>
                          <span className="text-[11px] text-slate-400 w-10 text-right">
                            {cat.percentage}%
                          </span>
                        </div>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, cat.percentage)}%`,
                            backgroundColor: cat.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Section: Recent Transactions & Savings Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        {widgets.recent && (
          <div className="lg:col-span-2 p-5 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Recent Activity
                </h3>
                <p className="text-xs text-slate-400">Latest financial transactions</p>
              </div>
              <button
                onClick={() => navigate('/transactions')}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {data?.recentTransactions?.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No recent transactions.</p>
              ) : (
                data?.recentTransactions?.map((tx: any) => {
                  const Icon = getCategoryIcon(tx.category?.icon || 'Tag');
                  const isExpense = tx.type === 'EXPENSE';
                  const isIncome = tx.type === 'INCOME';

                  return (
                    <div
                      key={tx.id}
                      className="py-3 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-xl transition"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold ${
                            isIncome
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : isExpense
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {tx.description}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                            <span>{formatDate(tx.date)}</span>
                            <span>•</span>
                            <span>{tx.account?.name || 'Account'}</span>
                            {isExpense && !tx.isNecessary && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 text-[9px] font-semibold">
                                Discretionary
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <p
                          className={`font-bold text-sm ${
                            isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isExpense
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {isIncome ? '+' : isExpense ? '-' : ''}
                          {formatCurrency(tx.amount)}
                        </p>
                        <p className="text-[10px] text-slate-400 uppercase">{tx.paymentMethod}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Savings Goals Widget */}
        {widgets.savings && (
          <div className="p-5 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">
                    Savings Goals
                  </h3>
                  <p className="text-xs text-slate-400">Target milestones</p>
                </div>
                <button
                  onClick={() => navigate('/savings')}
                  className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                  title="Add Goal"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                {data?.savingsGoals?.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    No active savings goals. Create one!
                  </p>
                ) : (
                  data?.savingsGoals?.map((g: any) => {
                    const pct = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
                    return (
                      <div
                        key={g.id}
                        className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {g.name}
                          </span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {pct}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-500 h-full rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>{formatCurrency(g.currentAmount)}</span>
                          <span>Target: {formatCurrency(g.targetAmount)}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <button
              onClick={() => navigate('/savings')}
              className="mt-4 w-full py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition flex items-center justify-center gap-1"
            >
              <span>Manage Goals</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
