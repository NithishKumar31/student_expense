import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { roundMoney } from '../utils/financialCalculations.js';

export const createAccountSchema = z.object({
  name: z.string().min(1, 'Account name is required'),
  type: z.enum(['CASH', 'BANK', 'SAVINGS', 'WALLET', 'OTHER']),
  balance: z.number().min(0, 'Initial balance cannot be negative').default(0),
  color: z.string().optional().default('#10b981'),
  isDefault: z.boolean().optional().default(false),
});

export const updateAccountSchema = z.object({
  name: z.string().min(1).optional(),
  type: z.enum(['CASH', 'BANK', 'SAVINGS', 'WALLET', 'OTHER']).optional(),
  color: z.string().optional(),
  isDefault: z.boolean().optional(),
});

export const transferSchema = z.object({
  sourceAccountId: z.string().min(1, 'Source account is required'),
  destinationAccountId: z.string().min(1, 'Destination account is required'),
  amount: z.number().positive('Transfer amount must be greater than zero'),
  description: z.string().optional(),
  date: z.string().optional(),
});

export async function getAccounts(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const accounts = await prisma.account.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    include: {
      _count: {
        select: { transactions: true },
      },
    },
  });

  const totalBalance = roundMoney(
    accounts.reduce((sum, acc) => sum + acc.balance, 0)
  );

  res.json({
    success: true,
    accounts,
    totalBalance,
  });
}

export async function createAccount(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { name, type, balance, color, isDefault } = req.body;

  if (isDefault) {
    // Unset any existing default account
    await prisma.account.updateMany({
      where: { userId, isDefault: true },
      data: { isDefault: false },
    });
  }

  const account = await prisma.account.create({
    data: {
      userId,
      name,
      type,
      balance: roundMoney(balance),
      color,
      isDefault: !!isDefault,
    },
  });

  res.status(201).json({
    success: true,
    message: 'Account created successfully',
    account,
  });
}

export async function updateAccount(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;
  const { name, type, color, isDefault } = req.body;

  const existing = await prisma.account.findFirst({
    where: { id, userId },
  });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Account not found' });
    return;
  }

  if (isDefault) {
    await prisma.account.updateMany({
      where: { userId, isDefault: true },
      data: { isDefault: false },
    });
  }

  const updated = await prisma.account.update({
    where: { id },
    data: {
      ...(name ? { name } : {}),
      ...(type ? { type } : {}),
      ...(color ? { color } : {}),
      ...(isDefault !== undefined ? { isDefault } : {}),
    },
  });

  res.json({
    success: true,
    message: 'Account updated successfully',
    account: updated,
  });
}

export async function deleteAccount(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  const account = await prisma.account.findFirst({
    where: { id, userId },
    include: {
      _count: {
        select: { transactions: true, destinationTransfers: true },
      },
    },
  });

  if (!account) {
    res.status(404).json({ success: false, message: 'Account not found' });
    return;
  }

  const txCount = account._count.transactions + account._count.destinationTransfers;
  if (txCount > 0) {
    res.status(400).json({
      success: false,
      message: `Cannot delete account with ${txCount} linked transactions. Please reassign or delete transactions first.`,
    });
    return;
  }

  await prisma.account.delete({ where: { id } });

  res.json({ success: true, message: 'Account deleted successfully' });
}

export async function transferBetweenAccounts(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { sourceAccountId, destinationAccountId, amount, description, date } = req.body;

  if (sourceAccountId === destinationAccountId) {
    res.status(400).json({ success: false, message: 'Source and destination accounts must be different' });
    return;
  }

  const roundedAmount = roundMoney(amount);

  // Atomic Transfer using Prisma transaction
  try {
    const result = await prisma.$transaction(async (tx) => {
      const source = await tx.account.findFirst({
        where: { id: sourceAccountId, userId },
      });
      const dest = await tx.account.findFirst({
        where: { id: destinationAccountId, userId },
      });

      if (!source || !dest) {
        throw new Error('One or both accounts were not found');
      }

      if (source.balance < roundedAmount) {
        throw new Error(`Insufficient balance in ${source.name}. Available: ${source.balance}, Required: ${roundedAmount}`);
      }

      // 1. Deduct from source
      const updatedSource = await tx.account.update({
        where: { id: sourceAccountId },
        data: { balance: roundMoney(source.balance - roundedAmount) },
      });

      // 2. Add to destination
      const updatedDest = await tx.account.update({
        where: { id: destinationAccountId },
        data: { balance: roundMoney(dest.balance + roundedAmount) },
      });

      // 3. Record TRANSFER transaction (does NOT count as income or expense)
      const transaction = await tx.transaction.create({
        data: {
          userId,
          accountId: sourceAccountId,
          destinationAccountId: destinationAccountId,
          type: 'TRANSFER',
          amount: roundedAmount,
          date: date ? new Date(date) : new Date(),
          description: description || `Transfer from ${source.name} to ${dest.name}`,
          paymentMethod: 'TRANSFER',
          isNecessary: true,
        },
      });

      return { transaction, updatedSource, updatedDest };
    });

    res.json({
      success: true,
      message: 'Transfer completed successfully',
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || 'Transfer failed',
    });
  }
}

export async function getAccountHistory(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  const transactions = await prisma.transaction.findMany({
    where: {
      userId,
      OR: [
        { accountId: id },
        { destinationAccountId: id },
      ],
    },
    orderBy: { date: 'desc' },
    include: {
      category: true,
      account: true,
      destinationAccount: true,
    },
  });

  res.json({ success: true, transactions });
}
