import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  FileText,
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
  Legend,
  CartesianGrid,
} from 'recharts';
import { apiService } from '../services/api.js';
import { formatCurrency } from '../utils/formatters.js';

export const AnalyticsPage: React.FC = () => {
  const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'year'>('month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const params: any = { period };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await apiService.getReports(params);
      if (res.data?.success) setReportData(res.data);
    } catch (err) {
      console.error('Failed to load reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [period, startDate, endDate]);

  const summary = reportData?.summary || {};
  const categories = reportData?.categoryBreakdown || [];

  return (
    <div className="space-y-5 pb-12">
      {/* Carbon Hero Banner */}
      <div className="bg-carbon-card text-white p-6 rounded-3xl shadow-lg border border-neutral-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 text-neutral-300">
            Financial Intelligence & Audit Reports
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-3">
            Reports & Analytics
          </h2>
          <p className="text-xs text-neutral-300 mt-1">
            Export comprehensive PDF statements and Excel workbooks for your records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={apiService.getExcelExportUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-medium text-xs rounded-full transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel Export</span>
          </a>
          <a
            href={apiService.getPdfExportUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-xs rounded-full shadow-sm transition"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF Statement</span>
          </a>
        </div>
      </div>

      {/* Period & Date Range Filter */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1 bg-[#F3F4F6] dark:bg-neutral-800 p-1 rounded-full">
          {(['day', 'week', 'month', 'year'] as const).map((p) => (
            <button
              key={p}
              onClick={() => {
                setPeriod(p);
                setStartDate('');
                setEndDate('');
              }}
              className={`px-3.5 py-1.5 rounded-full font-semibold capitalize transition ${
                period === p
                  ? 'bg-[#73767C] text-white shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              {p === 'day' ? 'Today' : p === 'week' ? 'This Week' : p === 'month' ? 'This Month' : 'This Year'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-neutral-400">Range:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-1.5 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
          />
          <span className="text-neutral-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-1.5 bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
          />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-5">
          <span className="text-xs font-medium text-neutral-500">Period Income</span>
          <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
            {formatCurrency(summary.totalIncome || 0)}
          </p>
        </div>

        <div className="surface-card p-5">
          <span className="text-xs font-medium text-neutral-500">Period Expenses</span>
          <p className="text-xl sm:text-2xl font-bold text-neutral-950 dark:text-white mt-2">
            {formatCurrency(summary.totalExpense || 0)}
          </p>
        </div>

        <div className="surface-card p-5">
          <span className="text-xs font-medium text-neutral-500">Net Period Savings</span>
          <p className="text-xl sm:text-2xl font-bold text-neutral-950 dark:text-white mt-2">
            {formatCurrency(summary.netSavings || 0)}
          </p>
          <p className="text-[11px] text-neutral-400 mt-1">
            Savings Rate: {summary.savingsRate || 0}%
          </p>
        </div>

        <div className="surface-card p-5">
          <span className="text-xs font-medium text-neutral-500">Discretionary Ratio</span>
          <p className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400 mt-2">
            {summary.unnecessaryPercentage || 0}%
          </p>
          <p className="text-[11px] text-neutral-400 mt-1">
            {formatCurrency(summary.unnecessaryExpense || 0)} non-essential
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card p-6">
          <h3 className="font-semibold text-neutral-900 dark:text-white text-base mb-1">
            Category Spending Distribution
          </h3>
          <p className="text-xs text-neutral-400 mb-4">Volume by expense category</p>

          <div className="h-64 w-full">
            {loading ? (
              <p className="py-16 text-center text-xs text-neutral-400">Loading chart...</p>
            ) : categories.length === 0 ? (
              <p className="py-16 text-center text-xs text-neutral-400">No data for this period.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categories} layout="vertical" margin={{ left: 10, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#71717A' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#71717A' }} width={95} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val: any) => [formatCurrency(Number(val)), 'Spent']}
                    contentStyle={{
                      backgroundColor: '#1F2125',
                      borderRadius: '12px',
                      border: 'none',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="amount" fill="#1F2125" radius={[0, 8, 8, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="surface-card p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-semibold text-neutral-900 dark:text-white text-base mb-1">
              Essential vs Discretionary Ratio
            </h3>
            <p className="text-xs text-neutral-400 mb-4">Necessary essentials vs discretionary spending</p>

            <div className="h-56 w-full flex items-center justify-center">
              {summary.totalExpense === 0 ? (
                <p className="text-xs text-neutral-400">No expenses recorded in this period.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Necessary', value: summary.necessaryExpense || 0 },
                        { name: 'Discretionary', value: summary.unnecessaryExpense || 0 },
                      ]}
                      dataKey="value"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={4}
                    >
                      <Cell fill="#1F2125" />
                      <Cell fill="#8B8D93" />
                    </Pie>
                    <Tooltip
                      formatter={(val: any) => [formatCurrency(Number(val)), 'Amount']}
                      contentStyle={{
                        backgroundColor: '#1F2125',
                        borderRadius: '12px',
                        border: 'none',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800 grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-[#F3F4F6] dark:bg-neutral-800/60 rounded-2xl">
              <span className="text-neutral-500 font-medium">Necessary</span>
              <p className="font-bold text-neutral-950 dark:text-white mt-0.5">
                {formatCurrency(summary.necessaryExpense || 0)}
              </p>
            </div>
            <div className="p-3 bg-[#F3F4F6] dark:bg-neutral-800/60 rounded-2xl">
              <span className="text-neutral-500 font-medium">Discretionary</span>
              <p className="font-bold text-neutral-950 dark:text-white mt-0.5">
                {formatCurrency(summary.unnecessaryExpense || 0)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
