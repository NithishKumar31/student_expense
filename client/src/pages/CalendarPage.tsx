import React, { useState, useEffect } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  X,
  Plus,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { Transaction } from '../types/index.js';
import { formatCurrency, formatDate, getCategoryIcon } from '../utils/formatters.js';

export const CalendarPage: React.FC = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  // Day detail modal
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const fetchMonthTransactions = async () => {
    try {
      setLoading(true);
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();

      const start = new Date(year, month, 1).toISOString();
      const end = new Date(year, month + 1, 0, 23, 59, 59, 999).toISOString();

      const res = await apiService.getTransactions({
        startDate: start,
        endDate: end,
        limit: 500,
      });

      if (res.data?.success) {
        setTransactions(res.data.transactions || []);
      }
    } catch (err) {
      console.error('Failed to load calendar transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMonthTransactions();
  }, [currentDate]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay();

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const today = () => {
    setCurrentDate(new Date());
  };

  // Group transactions by day
  const dayTxMap = new Map<number, { expenses: number; income: number; items: Transaction[] }>();
  for (const tx of transactions) {
    const d = new Date(tx.date);
    const day = d.getDate();
    const existing = dayTxMap.get(day) || { expenses: 0, income: 0, items: [] };
    if (tx.type === 'EXPENSE') existing.expenses += tx.amount;
    else if (tx.type === 'INCOME') existing.income += tx.amount;
    existing.items.push(tx);
    dayTxMap.set(day, existing);
  }

  const selectedDayItems = selectedDay
    ? dayTxMap.get(selectedDay.getDate())?.items || []
    : [];

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 text-white p-6 rounded-3xl shadow-xl">
        <div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-900/60 border border-emerald-600 text-emerald-300">
            Chronological Financial Map
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            Financial Calendar
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Explore daily cashflow patterns and review transaction activity by date.
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={today}
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-xs font-semibold rounded-xl transition"
          >
            Today
          </button>
          <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl">
            <button
              onClick={prevMonth}
              className="p-1 hover:bg-white/20 rounded-lg transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-bold whitespace-nowrap">
              {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <button
              onClick={nextMonth}
              className="p-1 hover:bg-white/20 rounded-lg transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 sm:p-6 overflow-hidden">
        {/* Day headers */}
        <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-bold text-slate-400 uppercase">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-2">
          {/* Empty cells before month start */}
          {Array.from({ length: firstDayIndex }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="h-20 sm:h-24 rounded-2xl bg-slate-50/50 dark:bg-slate-800/20 border border-transparent"
            />
          ))}

          {/* Month days */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const dayData = dayTxMap.get(dayNum);
            const isToday =
              new Date().getDate() === dayNum &&
              new Date().getMonth() === month &&
              new Date().getFullYear() === year;

            return (
              <div
                key={`day-${dayNum}`}
                onClick={() => setSelectedDay(new Date(year, month, dayNum))}
                className={`h-20 sm:h-24 p-2 rounded-2xl border transition cursor-pointer flex flex-col justify-between ${
                  isToday
                    ? 'border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20'
                    : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 hover:shadow-md'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold ${
                      isToday
                        ? 'w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {dayNum}
                  </span>
                  {dayData && (
                    <span className="text-[9px] text-slate-400 font-semibold hidden sm:inline">
                      {dayData.items.length} tx
                    </span>
                  )}
                </div>

                <div className="space-y-0.5">
                  {dayData && dayData.income > 0 && (
                    <span className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-400 truncate">
                      +{formatCurrency(dayData.income)}
                    </span>
                  )}
                  {dayData && dayData.expenses > 0 && (
                    <span className="block text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate">
                      -{formatCurrency(dayData.expenses)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Transaction Drawer / Modal */}
      {selectedDay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Activity on {formatDate(selectedDay.toISOString())}
                </h3>
                <p className="text-xs text-slate-400">
                  {selectedDayItems.length} transactions recorded
                </p>
              </div>
              <button
                onClick={() => setSelectedDay(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {selectedDayItems.length === 0 ? (
                <p className="py-8 text-center text-slate-400">
                  No income or expenses logged for this date.
                </p>
              ) : (
                selectedDayItems.map((tx) => {
                  const Icon = getCategoryIcon(tx.category?.icon || 'Tag');
                  const isExpense = tx.type === 'EXPENSE';
                  const isIncome = tx.type === 'INCOME';

                  return (
                    <div key={tx.id} className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold ${
                            isIncome
                              ? 'bg-emerald-100 text-emerald-700'
                              : isExpense
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {tx.description}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {tx.account?.name} • {tx.paymentMethod}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`font-bold text-sm ${
                          isIncome
                            ? 'text-emerald-600'
                            : isExpense
                            ? 'text-rose-600'
                            : 'text-blue-600'
                        }`}
                      >
                        {isIncome ? '+' : isExpense ? '-' : ''}
                        {formatCurrency(tx.amount)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
