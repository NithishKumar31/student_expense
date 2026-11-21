import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { roundMoney } from '../utils/financialCalculations.js';

export const createBudgetSchema = z.object({
  categoryId: z.string().optional().nullable(),
  period: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']),
  amount: z.number().positive('Budget amount must be greater than zero'),
  startDate: z.string().optional(),
  endDate: z.string().optional().nullable(),
});

export const updateBudgetSchema = z.object({
  amount: z.number().positive().optional(),
  period: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).optional(),
  categoryId: z.string().optional().nullable(),
});

export async function getBudgets(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);

  const dayOfWeek = now.getDay();
  const diffToMonday = (dayOfWeek + 6) % 7;
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0);

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);

  const budgets = await prisma.budget.findMany({
    where: { userId },
    include: { category: true },
    orderBy: { createdAt: 'desc' },
  });

  const budgetsWithProgress = await Promise.all(
    budgets.map(async (budget) => {
      let periodStart = startOfMonth;
      if (budget.period === 'DAILY') periodStart = startOfToday;
      else if (budget.period === 'WEEKLY') periodStart = startOfWeek;

      const whereClause: any = {
        userId,
        type: 'EXPENSE',
        date: { gte: periodStart },
      };

      if (budget.categoryId) {
        whereClause.categoryId = budget.categoryId;
      }

      const spentAgg = await prisma.transaction.aggregate({
        where: whereClause,
        _sum: { amount: true },
      });

      const spent = roundMoney(spentAgg._sum.amount || 0);
      const remaining = roundMoney(Math.max(0, budget.amount - spent));
      const percentage = roundMoney((spent / budget.amount) * 100);
      const isExceeded = spent > budget.amount;
      const isWarning = percentage >= 85 && !isExceeded;

      return {
        ...budget,
        spent,
        remaining,
        percentage,
        isExceeded,
        isWarning,
      };
    })
  );

  res.json({ success: true, budgets: budgetsWithProgress });
}

export async function createBudget(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { categoryId, period, amount, startDate, endDate } = req.body;

  const budget = await prisma.budget.create({
    data: {
      userId,
      categoryId: categoryId || null,
      period,
      amount: roundMoney(amount),
      startDate: startDate ? new Date(startDate) : new Date(),
      endDate: endDate ? new Date(endDate) : null,
    },
    include: { category: true },
  });

  res.status(201).json({ success: true, message: 'Budget set successfully', budget });
}

export async function updateBudget(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;
  const { amount, period, categoryId } = req.body;

  const existing = await prisma.budget.findFirst({
    where: { id, userId },
  });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Budget not found' });
    return;
  }

  const updated = await prisma.budget.update({
    where: { id },
    data: {
      ...(amount ? { amount: roundMoney(amount) } : {}),
      ...(period ? { period } : {}),
      ...(categoryId !== undefined ? { categoryId: categoryId || null } : {}),
    },
    include: { category: true },
  });

  res.json({ success: true, message: 'Budget updated successfully', budget: updated });
}

export async function deleteBudget(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  const existing = await prisma.budget.findFirst({
    where: { id, userId },
  });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Budget not found' });
    return;
  }

  await prisma.budget.delete({ where: { id } });

  res.json({ success: true, message: 'Budget removed successfully' });
}
