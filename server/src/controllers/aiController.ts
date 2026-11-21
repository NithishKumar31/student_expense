import { Request, Response } from 'express';
import prisma from '../prisma.js';
import { roundMoney, formatCurrency } from '../utils/financialCalculations.js';
import { config } from '../config/index.js';

interface FinancialMetrics {
  currentMonthName: string;
  previousMonthName: string;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate: number;
  previousMonthExpenses: number;
  expenseChangePercent: number;
  unnecessaryExpenseTotal: number;
  unnecessaryPercent: number;
  topSpendingCategories: { name: string; amount: number; percentage: number }[];
  budgetAlerts: string[];
}

async function computeActualFinancialMetrics(userId: string): Promise<FinancialMetrics> {
  const now = new Date();
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
  const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  const currentMonthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previousMonthName = prevMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // 1. Current month totals
  const [currentIncAgg, currentExpAgg, currentUnnecessaryAgg, prevExpAgg] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId, type: 'INCOME', date: { gte: currentMonthStart } },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', date: { gte: currentMonthStart } },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', isNecessary: false, date: { gte: currentMonthStart } },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', date: { gte: prevMonthStart, lte: prevMonthEnd } },
      _sum: { amount: true },
    }),
  ]);

  const totalIncome = roundMoney(currentIncAgg._sum.amount || 0);
  const totalExpenses = roundMoney(currentExpAgg._sum.amount || 0);
  const netSavings = roundMoney(Math.max(0, totalIncome - totalExpenses));
  const savingsRate = totalIncome > 0 ? roundMoney((netSavings / totalIncome) * 100) : 0;

  const previousMonthExpenses = roundMoney(prevExpAgg._sum.amount || 0);
  let expenseChangePercent = 0;
  if (previousMonthExpenses > 0) {
    expenseChangePercent = roundMoney(
      ((totalExpenses - previousMonthExpenses) / previousMonthExpenses) * 100
    );
  }

  const unnecessaryExpenseTotal = roundMoney(currentUnnecessaryAgg._sum.amount || 0);
  const unnecessaryPercent = totalExpenses > 0 ? roundMoney((unnecessaryExpenseTotal / totalExpenses) * 100) : 0;

  // 2. Category Breakdown
  const catAgg = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: { userId, type: 'EXPENSE', date: { gte: currentMonthStart } },
    _sum: { amount: true },
    orderBy: { _sum: { amount: 'desc' } },
  });

  const categories = await prisma.category.findMany({
    where: { OR: [{ userId: null }, { userId }] },
  });
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const topSpendingCategories = catAgg.slice(0, 5).map((item) => {
    const name = item.categoryId ? catMap.get(item.categoryId) || 'Other' : 'Uncategorized';
    const amount = roundMoney(item._sum.amount || 0);
    const percentage = totalExpenses > 0 ? roundMoney((amount / totalExpenses) * 100) : 0;
    return { name, amount, percentage };
  });

  // 3. Budgets check
  const budgets = await prisma.budget.findMany({
    where: { userId, period: 'MONTHLY' },
    include: { category: true },
  });

  const budgetAlerts: string[] = [];
  for (const b of budgets) {
    const spentAgg = await prisma.transaction.aggregate({
      where: {
        userId,
        type: 'EXPENSE',
        date: { gte: currentMonthStart },
        ...(b.categoryId ? { categoryId: b.categoryId } : {}),
      },
      _sum: { amount: true },
    });
    const spent = roundMoney(spentAgg._sum.amount || 0);
    const label = b.category ? b.category.name : 'Overall Monthly Budget';
    if (spent > b.amount) {
      budgetAlerts.push(`${label} exceeded by ${formatCurrency(spent - b.amount)} (${roundMoney((spent / b.amount) * 100)}% utilized)`);
    } else if (spent >= b.amount * 0.85) {
      budgetAlerts.push(`${label} has reached ${roundMoney((spent / b.amount) * 100)}% of limit`);
    }
  }

  return {
    currentMonthName,
    previousMonthName,
    totalIncome,
    totalExpenses,
    netSavings,
    savingsRate,
    previousMonthExpenses,
    expenseChangePercent,
    unnecessaryExpenseTotal,
    unnecessaryPercent,
    topSpendingCategories,
    budgetAlerts,
  };
}

/**
 * Intelligent Rule-Based Financial Advisor
 * Fully deterministic, mathematically verified, non-judgmental financial intelligence fallback
 */
function generateDeterministicFinancialAdvice(metrics: FinancialMetrics, userPrompt?: string): {
  summary: string;
  insights: string[];
  recommendations: string[];
} {
  const insights: string[] = [];
  const recommendations: string[] = [];

  // Month-over-month comparison insight
  if (metrics.previousMonthExpenses > 0) {
    if (metrics.expenseChangePercent > 0) {
      insights.push(
        `Your expenses increased by ${Math.abs(metrics.expenseChangePercent)}% compared with ${metrics.previousMonthName} (${formatCurrency(metrics.totalExpenses)} vs ${formatCurrency(metrics.previousMonthExpenses)}).`
      );
    } else if (metrics.expenseChangePercent < 0) {
      insights.push(
        `Great discipline! Your expenses decreased by ${Math.abs(metrics.expenseChangePercent)}% compared with ${metrics.previousMonthName}.`
      );
    } else {
      insights.push(`Your spending is virtually flat compared with last month.`);
    }
  } else {
    insights.push(`Logged ${formatCurrency(metrics.totalExpenses)} in total expenses so far for ${metrics.currentMonthName}.`);
  }

  // Top spending category analysis
  if (metrics.topSpendingCategories.length > 0) {
    const top = metrics.topSpendingCategories[0];
    insights.push(
      `Your largest expense category is **${top.name}**, taking up ${top.percentage}% (${formatCurrency(top.amount)}) of your total spending.`
    );
  }

  // Unnecessary expenses analysis (non-shaming, constructive)
  if (metrics.unnecessaryExpenseTotal > 0) {
    insights.push(
      `Discretionary / non-essential spending stands at ${formatCurrency(metrics.unnecessaryExpenseTotal)} (${metrics.unnecessaryPercent}% of total).`
    );
    recommendations.push(
      `Redirecting even 20% of non-essential purchases could add ${formatCurrency(metrics.unnecessaryExpenseTotal * 0.2)} directly into your savings goals this month.`
    );
  } else {
    insights.push(`You have kept discretionary impulse expenses to a minimum this month!`);
  }

  // Savings rate recommendations
  if (metrics.totalIncome > 0) {
    if (metrics.savingsRate >= 30) {
      recommendations.push(
        `Excellent savings rate of ${metrics.savingsRate}%. Consider locking surplus funds into high-yield savings or investment vehicles.`
      );
    } else if (metrics.savingsRate > 0) {
      recommendations.push(
        `Your current savings rate is ${metrics.savingsRate}%. Aim for the classic 50/30/20 rule (50% essentials, 30% lifestyle, 20% savings) to build financial resilience.`
      );
    } else {
      recommendations.push(
        `Expenses matched or exceeded income this month. Prioritize tracking small discretionary daily spends and establishing an emergency buffer.`
      );
    }
  }

  // Budget alerts
  if (metrics.budgetAlerts.length > 0) {
    recommendations.push(...metrics.budgetAlerts.map((b) => `⚠️ Budget Alert: ${b}.`));
  } else {
    recommendations.push(`All active budget limits are currently well within targets.`);
  }

  const summary = `Financial Overview for ${metrics.currentMonthName}: Total Income: ${formatCurrency(metrics.totalIncome)} | Expenses: ${formatCurrency(metrics.totalExpenses)} | Net Savings: ${formatCurrency(metrics.netSavings)} (${metrics.savingsRate}%).`;

  return { summary, insights, recommendations };
}

export async function getInsights(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const metrics = await computeActualFinancialMetrics(userId);
  const advice = generateDeterministicFinancialAdvice(metrics);

  res.json({
    success: true,
    metrics,
    summary: advice.summary,
    insights: advice.insights,
    recommendations: advice.recommendations,
  });
}

export async function askAssistant(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { message } = req.body;

  const metrics = await computeActualFinancialMetrics(userId);
  const deterministic = generateDeterministicFinancialAdvice(metrics, message);

  // If Gemini API key is configured, query Gemini with verified numbers as context
  if (config.geminiApiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${config.geminiApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `You are SmartSpend AI, a friendly, encouraging, empathetic, and financially astute personal finance assistant.
Never shame the user. Use the following accurate mathematical financial data calculated by the backend:
- Current Month: ${metrics.currentMonthName}
- Total Income: ${formatCurrency(metrics.totalIncome)}
- Total Expenses: ${formatCurrency(metrics.totalExpenses)}
- Net Savings: ${formatCurrency(metrics.netSavings)} (Savings Rate: ${metrics.savingsRate}%)
- Previous Month Expenses: ${formatCurrency(metrics.previousMonthExpenses)} (MoM change: ${metrics.expenseChangePercent}%)
- Discretionary/Unnecessary Expenses: ${formatCurrency(metrics.unnecessaryExpenseTotal)} (${metrics.unnecessaryPercent}%)
- Top Spending Categories: ${metrics.topSpendingCategories.map((c) => `${c.name}: ${formatCurrency(c.amount)} (${c.percentage}%)`).join(', ')}
- Budget Alerts: ${metrics.budgetAlerts.join('; ') || 'None'}

User Question: "${message}"

Provide a concise, helpful, and empathetic answer referencing these exact figures where relevant.`,
                  },
                ],
              },
            ],
          }),
        }
      );

      if (response.ok) {
        const data: any = await response.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) {
          res.json({
            success: true,
            reply,
            source: 'gemini',
            metrics,
          });
          return;
        }
      }
    } catch (e) {
      console.warn('Gemini API call failed, falling back to built-in rule engine', e);
    }
  }

  // Graceful deterministic fallback
  const fallbackReply = `Here is your spending analysis based on your real transactions for ${metrics.currentMonthName}:

• **Income vs Expense**: You earned ${formatCurrency(metrics.totalIncome)} and spent ${formatCurrency(metrics.totalExpenses)} (Savings: ${formatCurrency(metrics.netSavings)}).
• **Spending Trends**: ${deterministic.insights[0] || 'Tracking on pace.'}
• **Top Spending Area**: ${metrics.topSpendingCategories[0] ? `${metrics.topSpendingCategories[0].name} (${formatCurrency(metrics.topSpendingCategories[0].amount)}, ${metrics.topSpendingCategories[0].percentage}% of total)` : 'No major categories yet.'}
• **Savings Opportunities**: ${deterministic.recommendations[0]}

${metrics.budgetAlerts.length > 0 ? `⚠️ **Attention**: ${metrics.budgetAlerts[0]}` : '✅ All your budgets are on track!'}`;

  res.json({
    success: true,
    reply: fallbackReply,
    source: 'deterministic-engine',
    metrics,
  });
}
