import { Request, Response } from 'express';
import prisma from '../prisma.js';
import { roundMoney, formatCurrency } from '../utils/financialCalculations.js';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export async function getReports(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { period = 'month', startDate, endDate } = req.query;

  const now = new Date();
  let fromDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  let toDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  if (period === 'day') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    toDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  } else if (period === 'week') {
    const dayOfWeek = now.getDay();
    const diffToMonday = (dayOfWeek + 6) % 7;
    fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0);
  } else if (period === 'year') {
    fromDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
    toDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
  }

  if (startDate) fromDate = new Date(startDate as string);
  if (endDate) {
    toDate = new Date(endDate as string);
    toDate.setHours(23, 59, 59, 999);
  }

  // Fetch all transactions in date range
  const transactions = await prisma.transaction.findMany({
    where: {
      userId,
      date: { gte: fromDate, lte: toDate },
    },
    include: {
      category: true,
      account: true,
    },
    orderBy: { date: 'desc' },
  });

  const totalIncome = roundMoney(
    transactions.filter((t) => t.type === 'INCOME').reduce((sum, t) => sum + t.amount, 0)
  );
  const totalExpense = roundMoney(
    transactions.filter((t) => t.type === 'EXPENSE').reduce((sum, t) => sum + t.amount, 0)
  );
  const necessaryExpense = roundMoney(
    transactions
      .filter((t) => t.type === 'EXPENSE' && t.isNecessary)
      .reduce((sum, t) => sum + t.amount, 0)
  );
  const unnecessaryExpense = roundMoney(
    transactions
      .filter((t) => t.type === 'EXPENSE' && !t.isNecessary)
      .reduce((sum, t) => sum + t.amount, 0)
  );
  const netSavings = roundMoney(Math.max(0, totalIncome - totalExpense));
  const savingsRate = totalIncome > 0 ? roundMoney((netSavings / totalIncome) * 100) : 0;

  // Category breakdown
  const categoryMap = new Map<string, { name: string; amount: number; color: string; count: number }>();
  for (const t of transactions) {
    if (t.type === 'EXPENSE') {
      const catName = t.category?.name || 'Uncategorized';
      const catColor = t.category?.color || '#94a3b8';
      const existing = categoryMap.get(catName) || { name: catName, amount: 0, color: catColor, count: 0 };
      existing.amount = roundMoney(existing.amount + t.amount);
      existing.count += 1;
      categoryMap.set(catName, existing);
    }
  }

  const categoryBreakdown = Array.from(categoryMap.values())
    .map((c) => ({
      ...c,
      percentage: totalExpense > 0 ? roundMoney((c.amount / totalExpense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Payment method breakdown
  const paymentMethods: Record<string, number> = {};
  for (const t of transactions) {
    if (t.type === 'EXPENSE') {
      paymentMethods[t.paymentMethod] = roundMoney((paymentMethods[t.paymentMethod] || 0) + t.amount);
    }
  }

  res.json({
    success: true,
    period,
    range: { from: fromDate.toISOString(), to: toDate.toISOString() },
    summary: {
      totalIncome,
      totalExpense,
      netSavings,
      savingsRate,
      necessaryExpense,
      unnecessaryExpense,
      unnecessaryPercentage: totalExpense > 0 ? roundMoney((unnecessaryExpense / totalExpense) * 100) : 0,
      transactionCount: transactions.length,
    },
    categoryBreakdown,
    paymentMethods,
    transactions,
  });
}

export async function exportExcel(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const [transactions, accounts, categories] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId },
      include: { category: true, account: true },
      orderBy: { date: 'desc' },
    }),
    prisma.account.findMany({ where: { userId } }),
    prisma.category.findMany({ where: { OR: [{ userId: null }, { userId }] } }),
  ]);

  const txData = transactions.map((t) => ({
    Date: t.date.toISOString().split('T')[0],
    Type: t.type,
    Amount: t.amount,
    Description: t.description,
    Category: t.category?.name || 'N/A',
    Account: t.account?.name || 'N/A',
    PaymentMethod: t.paymentMethod,
    Classification: t.type === 'EXPENSE' ? (t.isNecessary ? 'Necessary' : 'Unnecessary') : 'N/A',
    Notes: t.notes || '',
  }));

  const accountData = accounts.map((a) => ({
    AccountName: a.name,
    Type: a.type,
    Balance: a.balance,
    IsDefault: a.isDefault ? 'Yes' : 'No',
  }));

  const wb = XLSX.utils.book_new();
  const wsTx = XLSX.utils.json_to_sheet(txData);
  const wsAcc = XLSX.utils.json_to_sheet(accountData);

  XLSX.utils.book_append_sheet(wb, wsTx, 'Transactions');
  XLSX.utils.book_append_sheet(wb, wsAcc, 'Accounts');

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename=SmartSpend_Financial_Report_${Date.now()}.xlsx`);
  res.send(buffer);
}

export async function exportPdf(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const user = await prisma.user.findUnique({ where: { id: userId } });

  const transactions = await prisma.transaction.findMany({
    where: { userId },
    include: { category: true, account: true },
    orderBy: { date: 'desc' },
    take: 100,
  });

  const totalIncome = roundMoney(
    transactions.filter((t) => t.type === 'INCOME').reduce((sum, t) => sum + t.amount, 0)
  );
  const totalExpense = roundMoney(
    transactions.filter((t) => t.type === 'EXPENSE').reduce((sum, t) => sum + t.amount, 0)
  );
  const netSavings = roundMoney(Math.max(0, totalIncome - totalExpense));

  const doc = new jsPDF();

  // Header
  doc.setFontSize(22);
  doc.setTextColor(16, 185, 129); // Emerald 500
  doc.text('SmartSpend - Financial Summary Report', 14, 20);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated for: ${user?.name || 'Valued User'} (${user?.email})`, 14, 28);
  doc.text(`Generated on: ${new Date().toLocaleDateString('en-US', { dateStyle: 'full' })}`, 14, 34);

  // Summary Metrics Table
  (autoTable as any)(doc, {
    startY: 42,
    head: [['Metric', 'Value']],
    body: [
      ['Total Recorded Income', formatCurrency(totalIncome)],
      ['Total Recorded Expenses', formatCurrency(totalExpense)],
      ['Net Savings', formatCurrency(netSavings)],
      ['Total Transactions Logged', transactions.length.toString()],
    ],
    theme: 'striped',
    headStyles: { fillColor: [16, 185, 129] },
  });

  // Recent Transactions Table
  const tableData = transactions.map((t) => [
    t.date.toISOString().split('T')[0],
    t.type,
    t.description,
    t.category?.name || 'N/A',
    formatCurrency(t.amount),
    t.account?.name || 'N/A',
  ]);

  const lastY = (doc as any).lastAutoTable?.finalY || 80;

  doc.setFontSize(14);
  doc.setTextColor(30, 41, 59);
  doc.text('Recent Transactions', 14, lastY + 12);

  (autoTable as any)(doc, {
    startY: lastY + 16,
    head: [['Date', 'Type', 'Description', 'Category', 'Amount', 'Account']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85] },
    styles: { fontSize: 8 },
  });

  const pdfOutput = doc.output('arraybuffer');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=SmartSpend_Statement_${Date.now()}.pdf`);
  res.send(Buffer.from(pdfOutput));
}
