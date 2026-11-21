import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { roundMoney } from '../utils/financialCalculations.js';

export const createSavingsGoalSchema = z.object({
  name: z.string().min(1, 'Goal name is required'),
  targetAmount: z.number().positive('Target amount must be greater than zero'),
  currentAmount: z.number().min(0).default(0),
  targetDate: z.string().min(1, 'Target date is required'),
  category: z.string().optional(),
});

export const updateSavingsGoalSchema = z.object({
  name: z.string().min(1).optional(),
  targetAmount: z.number().positive().optional(),
  currentAmount: z.number().min(0).optional(),
  targetDate: z.string().optional(),
  category: z.string().optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'PAUSED']).optional(),
});

export const contributeGoalSchema = z.object({
  amount: z.number().positive('Contribution amount must be greater than zero'),
  accountId: z.string().optional(), // If provided, deducts from account and transfers to savings
});

export async function getSavingsGoals(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const goals = await prisma.savingsGoal.findMany({
    where: { userId },
    orderBy: { targetDate: 'asc' },
  });

  const goalsWithProgress = goals.map((g) => {
    const percentage = roundMoney(Math.min(100, (g.currentAmount / g.targetAmount) * 100));
    const remaining = roundMoney(Math.max(0, g.targetAmount - g.currentAmount));
    const isCompleted = g.currentAmount >= g.targetAmount || g.status === 'COMPLETED';

    return {
      ...g,
      percentage,
      remaining,
      isCompleted,
    };
  });

  res.json({ success: true, goals: goalsWithProgress });
}

export async function createSavingsGoal(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { name, targetAmount, currentAmount, targetDate, category } = req.body;

  const goal = await prisma.savingsGoal.create({
    data: {
      userId,
      name,
      targetAmount: roundMoney(targetAmount),
      currentAmount: roundMoney(currentAmount || 0),
      targetDate: new Date(targetDate),
      category: category || null,
      status: currentAmount >= targetAmount ? 'COMPLETED' : 'ACTIVE',
    },
  });

  res.status(201).json({ success: true, message: 'Savings goal created successfully', goal });
}

export async function updateSavingsGoal(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;
  const data = req.body;

  const existing = await prisma.savingsGoal.findFirst({
    where: { id, userId },
  });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Savings goal not found' });
    return;
  }

  const newCurrent = data.currentAmount !== undefined ? roundMoney(data.currentAmount) : existing.currentAmount;
  const newTarget = data.targetAmount !== undefined ? roundMoney(data.targetAmount) : existing.targetAmount;
  const autoStatus = newCurrent >= newTarget ? 'COMPLETED' : existing.status;

  const updated = await prisma.savingsGoal.update({
    where: { id },
    data: {
      ...(data.name ? { name: data.name } : {}),
      ...(data.targetAmount ? { targetAmount: newTarget } : {}),
      ...(data.currentAmount !== undefined ? { currentAmount: newCurrent } : {}),
      ...(data.targetDate ? { targetDate: new Date(data.targetDate) } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      status: data.status || autoStatus,
    },
  });

  res.json({ success: true, message: 'Savings goal updated successfully', goal: updated });
}

export async function contributeToGoal(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;
  const { amount, accountId } = req.body;
  const contribution = roundMoney(amount);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const goal = await tx.savingsGoal.findFirst({
        where: { id, userId },
      });

      if (!goal) throw new Error('Savings goal not found');

      if (accountId) {
        const account = await tx.account.findFirst({
          where: { id: accountId, userId },
        });

        if (!account) throw new Error('Deduction account not found');
        if (account.balance < contribution) {
          throw new Error(`Insufficient funds in ${account.name}. Available: ${account.balance}`);
        }

        // Deduct from source account
        await tx.account.update({
          where: { id: accountId },
          data: { balance: roundMoney(account.balance - contribution) },
        });

        // Record a transaction for contribution
        await tx.transaction.create({
          data: {
            userId,
            accountId,
            type: 'TRANSFER',
            amount: contribution,
            description: `Savings contribution: ${goal.name}`,
            isNecessary: true,
          },
        });
      }

      const updatedCurrent = roundMoney(goal.currentAmount + contribution);
      const isCompleted = updatedCurrent >= goal.targetAmount;

      const updatedGoal = await tx.savingsGoal.update({
        where: { id },
        data: {
          currentAmount: updatedCurrent,
          status: isCompleted ? 'COMPLETED' : goal.status,
        },
      });

      return { updatedGoal, isCompleted };
    });

    res.json({
      success: true,
      message: `Contributed ${contribution} to ${result.updatedGoal.name}!`,
      goal: result.updatedGoal,
      isCompleted: result.isCompleted,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Contribution failed' });
  }
}

export async function deleteSavingsGoal(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  const existing = await prisma.savingsGoal.findFirst({
    where: { id, userId },
  });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Savings goal not found' });
    return;
  }

  await prisma.savingsGoal.delete({ where: { id } });

  res.json({ success: true, message: 'Savings goal deleted successfully' });
}
