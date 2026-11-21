import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import prisma from '../prisma.js';
import { config } from '../config/index.js';

export const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  initialPocketMoney: z.number().optional().default(0),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const resetPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const updatePreferencesSchema = z.object({
  currency: z.string().optional(),
  theme: z.string().optional(),
  dailyReminder: z.boolean().optional(),
  budgetAlertThreshold: z.number().min(0.1).max(1.0).optional(),
});

export async function signup(req: Request, res: Response): Promise<void> {
  const { name, email, password, initialPocketMoney } = req.body;

  const existing = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (existing) {
    res.status(409).json({ success: false, message: 'An account with this email already exists' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  // Transactionally create user, preferences, and default accounts
  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        passwordHash,
      },
    });

    await tx.userPreference.create({
      data: {
        userId: newUser.id,
        currency: 'INR',
        theme: 'dark',
        dailyReminder: true,
        budgetAlertThreshold: 0.85,
      },
    });

    // Create 3 default accounts
    const cashAccount = await tx.account.create({
      data: {
        userId: newUser.id,
        name: 'Cash Wallet',
        type: 'CASH',
        balance: initialPocketMoney > 0 ? initialPocketMoney : 0,
        isDefault: true,
        color: '#10b981',
      },
    });

    await tx.account.create({
      data: {
        userId: newUser.id,
        name: 'Bank Account',
        type: 'BANK',
        balance: 0,
        isDefault: false,
        color: '#3b82f6',
      },
    });

    await tx.account.create({
      data: {
        userId: newUser.id,
        name: 'Savings Account',
        type: 'SAVINGS',
        balance: 0,
        isDefault: false,
        color: '#8b5cf6',
      },
    });

    // If initial pocket money is provided, create an initial income transaction
    if (initialPocketMoney > 0) {
      await tx.transaction.create({
        data: {
          userId: newUser.id,
          accountId: cashAccount.id,
          type: 'INCOME',
          amount: initialPocketMoney,
          description: 'Initial Pocket Money / Opening Balance',
          paymentMethod: 'CASH',
          isNecessary: true,
        },
      });
    }

    return newUser;
  });

  const token = jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    config.jwtSecret,
    { expiresIn: '7d' }
  );

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: {
      preferences: true,
      accounts: true,
    },
  });

  if (!user) {
    res.status(401).json({ success: false, message: 'Invalid email or password' });
    return;
  }

  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) {
    res.status(401).json({ success: false, message: 'Invalid email or password' });
    return;
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    config.jwtSecret,
    { expiresIn: '7d' }
  );

  res.json({
    success: true,
    message: 'Login successful',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      preferences: user.preferences,
      accounts: user.accounts,
    },
  });
}

export async function getMe(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      preferences: true,
      accounts: {
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!user) {
    res.status(404).json({ success: false, message: 'User not found' });
    return;
  }

  res.json({ success: true, user });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const { email, newPassword } = req.body;

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (!user) {
    res.status(404).json({ success: false, message: 'No account found with this email' });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });

  res.json({ success: true, message: 'Password has been reset successfully. Please log in.' });
}

export async function updatePreferences(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const data = req.body;

  const updated = await prisma.userPreference.upsert({
    where: { userId },
    update: data,
    create: {
      userId,
      ...data,
    },
  });

  res.json({ success: true, message: 'Preferences updated successfully', preferences: updated });
}
