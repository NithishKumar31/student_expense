import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  SlidersHorizontal,
  Plus,
  Mic,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { apiService } from '../services/api.js';
import { formatCurrency, formatDate, getCategoryIcon } from '../utils/formatters.js';
import { useOutletContext, useNavigate } from 'react-router-dom';

type PeriodFilter = 'day' | 'week' | 'month' | 'year';

export const DashboardPage: React.FC = () => {
  const { onOpenVoiceModal } = useOutletContext<{ onOpenVoiceModal: () => void }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<any>(null);
  const [challenges, setChallenges] = useState<any[]>([]);
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [chartMode, setChartMode] = useState<'expenses' | 'comparison'>('expenses');
  const [calendarBaseDate, setCalendarBaseDate] = useState<Date>(new Date());

  const [widgets, setWidgets] = useState({
    metrics: true,
    charts: true,
    calendar: true,
    recent: true,
    categories: true,
  });
  const [showWidgetSettings, setShowWidgetSettings] = useState(false);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const [dashRes, chalRes] = await Promise.all([
        apiService.getDashboardData(),
        apiService.getChallenges(),
      ]);
      if (dashRes.data?.success) setData(dashRes.data.data);
      if (chalRes.data?.success) setChallenges(chalRes.data.history || []);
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

  const metrics = data?.metrics || {};

  // Compute displayed expense metric based on Day / Week / Month / Year pill
  const periodExpenseValue = useMemo(() => {
    if (period === 'day') return metrics.todayExpenses || 0;
    if (period === 'week') return metrics.weeklyExpenses || 0;
    if (period === 'year') {
      return (data?.monthlyTrend || []).reduce((sum: number, m: any) => sum + (m.expense || 0), 0);
    }
    return metrics.monthlyExpenses || 0;
  }, [period, metrics, data]);

  const periodRangeLabel = useMemo(() => {
    const now = new Date();
    if (period === 'day') {
      return now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    if (period === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      return `${start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} - ${now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }
    if (period === 'year') {
      return `1 Jan ${now.getFullYear()} - 31 Dec ${now.getFullYear()}`;
    }
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return `${start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} - ${end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }, [period]);

  // 5-day calendar strip centered on calendarBaseDate
  const weekStripDays = useMemo(() => {
    const days: Date[] = [];
    for (let offset = -2; offset <= 2; offset++) {
      const d = new Date(calendarBaseDate);
      d.setDate(calendarBaseDate.getDate() + offset);
      days.push(d);
    }
    return days;
  }, [calendarBaseDate]);

  // Donut progress percentage (Budget Health or Savings Progress)
  const budgetHealthPct = useMemo(() => {
    if (metrics.totalMonthlyBudgetLimit > 0) {
      return Math.min(100, Math.round(metrics.budgetUtilization || 0));
    }
    if (metrics.monthlyIncome > 0) {
      const savedPct = Math.max(
        0,
        Math.round(((metrics.monthlyIncome - (metrics.monthlyExpenses || 0)) / metrics.monthlyIncome) * 100)
      );
      return Math.min(100, savedPct);
    }
    return 0;
  }, [metrics]);

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (budgetHealthPct / 100) * ringCircumference;

  const expenseMoMChange = useMemo(() => {
    const prev = metrics.lastMonthExpenses || 0;
    const curr = metrics.monthlyExpenses || 0;
    if (prev === 0) return curr > 0 ? 100 : 0;
    return Math.round(((curr - prev) / prev) * 1000) / 10;
  }, [metrics]);

  const chartData = useMemo(() => {
    if (period === 'day' || period === 'week') {
      return (data?.dailySpending || []).map((d: any) => ({
        label: d.day,
        expense: d.expense,
        income: d.income,
      }));
    }
    return (data?.monthlyTrend || []).map((m: any) => ({
      label: m.month,
      expense: m.expense,
      income: m.income,
    }));
  }, [period, data]);

  const activeChallenge = challenges.find((c) => c.status === 'IN_PROGRESS');

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-8 h-8 border-2 border-neutral-900 dark:border-white border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-neutral-500">Loading your financial dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12">
      {/* Top Filter & Quick Action Strip (mirrors reference Day/Week/Month/Year + Date Range) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/expenses')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white text-xs font-semibold shadow-sm transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Expense</span>
          </button>
          <button
            onClick={() => navigate('/income')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#17181C] border border-neutral-200/80 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 text-xs font-semibold shadow-sm transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Income</span>
          </button>
          <button
            onClick={onOpenVoiceModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#17181C] border border-neutral-200/80 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 text-xs font-semibold shadow-sm transition active:scale-95 sm:hidden"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Voice</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Period Segmented Pills */}
          <div className="flex items-center bg-white/80 dark:bg-[#17181C] p-1 rounded-full border border-neutral-200/70 dark:border-neutral-800 shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
            {(['day', 'week', 'month', 'year'] as PeriodFilter[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3.5 py-1 rounded-full text-xs font-medium capitalize transition ${
                  period === p
                    ? 'bg-[#73767C] text-white shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Date Range Pill */}
          <button
            onClick={() => navigate('/calendar')}
            className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#17181C] border border-neutral-200/70 dark:border-neutral-800 text-xs font-medium text-neutral-600 dark:text-neutral-300 shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:border-neutral-300 transition"
          >
            <CalendarIcon className="w-3.5 h-3.5 text-neutral-400" />
            <span>{periodRangeLabel}</span>
          </button>

          {/* Customize Widgets Icon */}
          <button
            onClick={() => setShowWidgetSettings(!showWidgetSettings)}
            className="p-2 rounded-full bg-white dark:bg-[#17181C] border border-neutral-200/70 dark:border-neutral-800 text-neutral-500 hover:text-neutral-900 dark:hover:text-white shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition"
            title="Customize dashboard widgets"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Widget Customizer Panel */}
      {showWidgetSettings && (
        <div className="surface-card p-4 flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold text-neutral-700 dark:text-neutral-300">
            Dashboard Widgets:
          </span>
          {Object.keys(widgets).map((key) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer capitalize">
              <input
                type="checkbox"
                checked={(widgets as any)[key]}
                onChange={() => setWidgets((prev: any) => ({ ...prev, [key]: !prev[key] }))}
                className="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
              />
              <span className="text-neutral-600 dark:text-neutral-400">{key}</span>
            </label>
          ))}
        </div>
      )}

      {/* Row 1: 4 KPI Cards (First card is signature Carbon Black, next 3 are clean White) */}
      {widgets.metrics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Signature Dark Carbon Card — Total Balance */}
          <div className="bg-carbon-card rounded-3xl p-5 text-white shadow-lg border border-neutral-800/80 flex flex-col justify-between min-h-[126px]">
            <span className="text-xs font-medium text-neutral-300">Total Balance</span>
            <p className="text-2xl sm:text-3xl font-bold tracking-tight mt-2">
              {formatCurrency(metrics.totalBalance || 0)}
            </p>
            <div className="flex items-center gap-1.5 mt-3 text-[11px]">
              <span className="inline-flex items-center gap-0.5 text-emerald-400 font-semibold">
                <TrendingUp className="w-3 h-3" />
                {metrics.remainingBudget > 0
                  ? formatCurrency(metrics.remainingBudget)
                  : `${(data?.accounts || []).length} accounts`}
              </span>
              <span className="text-neutral-400">
                {metrics.remainingBudget > 0 ? 'budget remaining' : 'total net balance'}
              </span>
            </div>
          </div>

          {/* Card 2: Monthly Income */}
          <div className="surface-card p-5 flex flex-col justify-between min-h-[126px]">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Total Income
            </span>
            <p className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 dark:text-white mt-2">
              {formatCurrency(metrics.monthlyIncome || 0)}
            </p>
            <div className="flex items-center gap-1.5 mt-3 text-[11px]">
              <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                <TrendingUp className="w-3 h-3" />
                {formatCurrency(metrics.totalIncome || 0)}
              </span>
              <span className="text-neutral-400">lifetime inflow</span>
            </div>
          </div>

          {/* Card 3: Period Expenses */}
          <div className="surface-card p-5 flex flex-col justify-between min-h-[126px]">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 capitalize">
              {period === 'day' ? "Today's" : period === 'week' ? 'Weekly' : period === 'year' ? 'Yearly' : 'Monthly'} Expenses
            </span>
            <p className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 dark:text-white mt-2">
              {formatCurrency(periodExpenseValue)}
            </p>
            <div className="flex items-center gap-1.5 mt-3 text-[11px]">
              <span
                className={`inline-flex items-center gap-0.5 font-semibold ${
                  expenseMoMChange > 0
                    ? 'text-rose-500'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {expenseMoMChange > 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {Math.abs(expenseMoMChange)}%
              </span>
              <span className="text-neutral-400">from last month</span>
            </div>
          </div>

          {/* Card 4: Total Savings */}
          <div className="surface-card p-5 flex flex-col justify-between min-h-[126px]">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Total Savings
            </span>
            <p className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 dark:text-white mt-2">
              {formatCurrency(metrics.totalSavings || 0)}
            </p>
            <div className="flex items-center gap-1.5 mt-3 text-[11px]">
              <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                <TrendingUp className="w-3 h-3" />
                {(data?.savingsGoals || []).length} active
              </span>
              <span className="text-neutral-400">savings goals</span>
            </div>
          </div>
        </div>
      )}

      {/* Row 2: Middle Bento Grid (7 cols Pill Bar Chart + 5 cols Calendar & Ring Progress) */}
      {(widgets.charts || widgets.calendar) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Total Cashflow / Spending Pill Bar Chart */}
          {widgets.charts && (
            <div className={`${widgets.calendar ? 'lg:col-span-7' : 'lg:col-span-12'} surface-card p-6 flex flex-col justify-between`}>
              <div className="flex items-center justify-between gap-2 mb-5">
                <div className="flex items-center gap-3">
                  <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
                    {chartMode === 'expenses' ? 'Spending Trend' : 'Income vs Expenses'}
                  </h3>
                  <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-0.5 rounded-full text-[11px]">
                    <button
                      onClick={() => setChartMode('expenses')}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition ${
                        chartMode === 'expenses'
                          ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm'
                          : 'text-neutral-500'
                      }`}
                    >
                      Expenses
                    </button>
                    <button
                      onClick={() => setChartMode('comparison')}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition ${
                        chartMode === 'comparison'
                          ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm'
                          : 'text-neutral-500'
                      }`}
                    >
                      Cashflow
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => navigate('/analytics')}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-200 transition"
                  title="Open detailed analytics"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
                    barGap={6}
                  >
                    <defs>
                      <pattern
                        id="carbonStripe"
                        width="8"
                        height="8"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <rect width="8" height="8" fill="#1F2125" />
                        <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
                      </pattern>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" opacity={0.45} />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#71717A', fontWeight: 500 }}
                      dy={6}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#A1A1AA' }}
                      tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}K` : `${v}`)}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(0,0,0,0.03)', radius: 12 }}
                      formatter={(val: any, name: string) => [formatCurrency(Number(val)), name]}
                      contentStyle={{
                        backgroundColor: '#1F2125',
                        borderRadius: '14px',
                        border: 'none',
                        color: '#fff',
                        fontSize: '12px',
                        boxShadow: '0 10px 25px rgba(0,0,0,0.18)',
                      }}
                    />
                    {chartMode === 'comparison' ? (
                      <>
                        <Bar dataKey="income" name="Income" fill="#8B8D93" radius={[10, 10, 10, 10]} maxBarSize={26} />
                        <Bar dataKey="expense" name="Expenses" fill="url(#carbonStripe)" radius={[10, 10, 10, 10]} maxBarSize={26} />
                      </>
                    ) : (
                      <Bar dataKey="expense" name="Expenses" radius={[12, 12, 12, 12]} maxBarSize={36}>
                        {chartData.map((_: any, index: number) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={index === chartData.length - 1 ? '#8B8D93' : 'url(#carbonStripe)'}
                          />
                        ))}
                      </Bar>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Right: 5-Day Mini Calendar + Donut Health Card */}
          {widgets.calendar && (
            <div className={`${widgets.charts ? 'lg:col-span-5' : 'lg:col-span-12'} flex flex-col gap-5`}>
              {/* Mini Calendar Strip Card */}
              <div className="surface-card p-5">
                <div className="flex items-center justify-between mb-4">
                  <button
                    onClick={() => {
                      const d = new Date(calendarBaseDate);
                      d.setDate(d.getDate() - 5);
                      setCalendarBaseDate(d);
                    }}
                    className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 transition"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => navigate('/calendar')}
                    className="font-semibold text-sm text-neutral-900 dark:text-white hover:underline"
                  >
                    {calendarBaseDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  </button>
                  <button
                    onClick={() => {
                      const d = new Date(calendarBaseDate);
                      d.setDate(d.getDate() + 5);
                      setCalendarBaseDate(d);
                    }}
                    className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 transition"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-5 gap-2 text-center">
                  {weekStripDays.map((d) => {
                    const isSelected = d.toDateString() === calendarBaseDate.toDateString();
                    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
                    return (
                      <button
                        key={d.toISOString()}
                        onClick={() => setCalendarBaseDate(d)}
                        className={`flex flex-col items-center justify-center py-3 rounded-2xl transition ${
                          isSelected
                            ? 'bg-[#73767C] text-white shadow-md'
                            : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        <span
                          className={`text-[11px] font-medium ${
                            isSelected ? 'text-white/90' : 'text-neutral-400'
                          }`}
                        >
                          {dayName}
                        </span>
                        <span className="text-sm font-bold mt-2">{d.getDate()}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Circular Ring Progress Card (mirrors Community growth 65% card) */}
              <div
                onClick={() => navigate('/budgets')}
                className="surface-card p-5 flex items-center justify-between cursor-pointer hover:border-neutral-300 dark:hover:border-neutral-700 transition flex-1"
              >
                <div>
                  <h4 className="font-semibold text-sm text-neutral-900 dark:text-white">
                    {metrics.totalMonthlyBudgetLimit > 0 ? 'Budget Utilization' : 'Monthly Savings Rate'}
                  </h4>
                  <div className="flex items-center gap-1.5 mt-1.5 text-xs">
                    <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                      <TrendingUp className="w-3.5 h-3.5" />
                      {metrics.highestSpendingCategory
                        ? metrics.highestSpendingCategory.name
                        : activeChallenge
                        ? `${activeChallenge.daysCompleted}d streak`
                        : 'On track'}
                    </span>
                    <span className="text-neutral-400">
                      {metrics.highestSpendingCategory ? 'top category' : 'this month'}
                    </span>
                  </div>
                </div>

                {/* SVG Progress Ring */}
                <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                  <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                    <circle
                      cx="32"
                      cy="32"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      className="text-neutral-200 dark:text-neutral-800"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                      className="text-[#73767C] dark:text-neutral-300 transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute text-xs font-bold text-neutral-900 dark:text-white">
                    {budgetHealthPct}%
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional Category Breakdown Strip */}
      {widgets.categories && (data?.categoryBreakdown || []).length > 0 && (
        <div className="surface-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
              Category Breakdown
            </h3>
            <button
              onClick={() => navigate('/budgets')}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            >
              Manage Limits →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {data.categoryBreakdown.slice(0, 4).map((cat: any) => {
              const Icon = getCategoryIcon(cat.icon);
              return (
                <div
                  key={cat.categoryId}
                  className="p-3.5 rounded-2xl bg-[#F3F4F6] dark:bg-neutral-800/50 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-semibold text-neutral-800 dark:text-neutral-200">
                      <Icon className="w-3.5 h-3.5 text-neutral-600 dark:text-neutral-400" />
                      <span>{cat.name}</span>
                    </div>
                    <span className="text-neutral-500 font-semibold">{cat.percentage}%</span>
                  </div>
                  <p className="text-sm font-bold text-neutral-900 dark:text-white">
                    {formatCurrency(cat.amount)}
                  </p>
                  <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1F2125] dark:bg-white rounded-full"
                      style={{ width: `${Math.min(100, cat.percentage)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Row 3: Full-Width Recent Transactions Table (mirrors Course Purchases table) */}
      {widgets.recent && (
        <div className="surface-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
              Recent Transactions
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchDashboard}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-600 dark:text-neutral-300 transition"
                title="Refresh"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => navigate('/transactions')}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-600 dark:text-neutral-300 transition"
                title="View all transactions"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-neutral-400 font-medium border-b border-neutral-100 dark:border-neutral-800">
                  <th className="py-3 px-2 font-medium">Transaction</th>
                  <th className="py-3 px-2 font-medium">Account</th>
                  <th className="py-3 px-2 font-medium">Date</th>
                  <th className="py-3 px-2 font-medium">Amount</th>
                  <th className="py-3 px-2 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                {(data?.recentTransactions || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-neutral-400">
                      No transactions recorded yet. Add an expense or income to get started.
                    </td>
                  </tr>
                ) : (
                  data.recentTransactions.map((tx: any) => {
                    const Icon = getCategoryIcon(tx.category?.icon || 'Tag');
                    const isExpense = tx.type === 'EXPENSE';
                    const isIncome = tx.type === 'INCOME';

                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 transition"
                      >
                        <td className="py-3.5 px-2">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-200 shrink-0">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="font-semibold text-neutral-900 dark:text-white">
                                {tx.description}
                              </p>
                              <p className="text-[11px] text-neutral-400">
                                {tx.category?.name || tx.type}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-2 text-neutral-600 dark:text-neutral-300 font-medium">
                          {tx.account?.name || 'Account'}
                        </td>
                        <td className="py-3.5 px-2 text-neutral-500 whitespace-nowrap">
                          {formatDate(tx.date)}
                        </td>
                        <td
                          className={`py-3.5 px-2 font-semibold whitespace-nowrap ${
                            isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isExpense
                              ? 'text-neutral-900 dark:text-white'
                              : 'text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {isIncome ? '+' : isExpense ? '-' : ''}
                          {formatCurrency(tx.amount)}
                        </td>
                        <td className="py-3.5 px-2 text-right whitespace-nowrap">
                          <span
                            className={`inline-block px-3.5 py-1 rounded-full text-[11px] font-semibold ${
                              isIncome
                                ? 'bg-[#73767C] text-white'
                                : isExpense && !tx.isNecessary
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-neutral-200/80 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
                            }`}
                          >
                            {isIncome ? 'Income' : isExpense ? (tx.isNecessary ? 'Necessary' : 'Discretionary') : 'Transfer'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
