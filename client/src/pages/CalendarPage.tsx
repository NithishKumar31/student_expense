import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { apiService } from '../services/api.js';
import { Transaction } from '../types/index.js';
import { formatCurrency, formatDate, getCategoryIcon } from '../utils/formatters.js';

export const CalendarPage: React.FC = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const fetchMonthTransactions = async () => {
    try {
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
    }
  };

  useEffect(() => {
    fetchMonthTransactions();
  }, [currentDate]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay();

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

  const selectedDayItems = selectedDay ? dayTxMap.get(selectedDay.getDate())?.items || [] : [];

  return (
    <div className="space-y-5 pb-12">
      {/* Header Banner */}
      <div className="bg-carbon-card text-white p-6 rounded-3xl shadow-lg border border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 text-neutral-300">
            Chronological Financial Map
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3">
            Financial Calendar
          </h2>
          <p className="text-xs text-neutral-300 mt-1">
            Explore daily cashflow patterns and review transaction activity by date.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentDate(new Date())}
            className="px-4 py-1.5 bg-white/10 hover:bg-white/20 text-xs font-medium rounded-full transition"
          >
            Today
          </button>
          <div className="flex items-center gap-1 bg-white/10 p-1 rounded-full">
            <button
              onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
              className="p-1.5 hover:bg-white/20 rounded-full transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-semibold whitespace-nowrap">
              {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <button
              onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
              className="p-1.5 hover:bg-white/20 rounded-full transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="surface-card p-4 sm:p-6 overflow-hidden">
        <div className="grid grid-cols-7 gap-2 mb-2 text-center text-[11px] font-semibold text-neutral-400 uppercase">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-2">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: firstDayIndex }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="h-20 sm:h-24 rounded-2xl bg-neutral-100/50 dark:bg-neutral-800/20"
            />
          ))}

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
                className={`h-20 sm:h-24 p-2.5 rounded-2xl border transition cursor-pointer flex flex-col justify-between ${
                  isToday
                    ? 'bg-[#73767C] text-white border-transparent shadow-md'
                    : 'border-neutral-200/70 dark:border-neutral-800 bg-white dark:bg-[#17181C] hover:border-neutral-400 dark:hover:border-neutral-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold ${
                      isToday ? 'text-white' : 'text-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    {dayNum}
                  </span>
                  {dayData && (
                    <span
                      className={`text-[9px] font-semibold hidden sm:inline ${
                        isToday ? 'text-white/80' : 'text-neutral-400'
                      }`}
                    >
                      {dayData.items.length} tx
                    </span>
                  )}
                </div>

                <div className="space-y-0.5">
                  {dayData && dayData.income > 0 && (
                    <span
                      className={`block text-[10px] font-bold truncate ${
                        isToday ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      +{formatCurrency(dayData.income)}
                    </span>
                  )}
                  {dayData && dayData.expenses > 0 && (
                    <span
                      className={`block text-[10px] font-bold truncate ${
                        isToday ? 'text-rose-200' : 'text-neutral-900 dark:text-neutral-200'
                      }`}
                    >
                      -{formatCurrency(dayData.expenses)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Modal */}
      {selectedDay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <h3 className="font-semibold text-base text-neutral-900 dark:text-white">
                  Activity on {formatDate(selectedDay.toISOString())}
                </h3>
                <p className="text-xs text-neutral-400">{selectedDayItems.length} transactions recorded</p>
              </div>
              <button onClick={() => setSelectedDay(null)} className="p-1 rounded-full text-neutral-400 hover:text-neutral-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
              {selectedDayItems.length === 0 ? (
                <p className="py-8 text-center text-neutral-400">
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
                        <div className="w-8 h-8 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-200">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-neutral-900 dark:text-white">{tx.description}</p>
                          <p className="text-[10px] text-neutral-400">{tx.account?.name} • {tx.paymentMethod}</p>
                        </div>
                      </div>
                      <span
                        className={`font-bold text-sm ${
                          isIncome ? 'text-emerald-600' : isExpense ? 'text-neutral-900 dark:text-white' : 'text-neutral-500'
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
