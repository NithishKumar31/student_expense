import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';

export const createCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required'),
  icon: z.string().default('Tag'),
  color: z.string().default('#64748b'),
  type: z.enum(['EXPENSE', 'INCOME']).default('EXPENSE'),
  budgetLimit: z.number().positive().optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  type: z.enum(['EXPENSE', 'INCOME']).optional(),
  budgetLimit: z.number().nullable().optional(),
});

export async function getCategories(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const categories = await prisma.category.findMany({
    where: {
      OR: [
        { userId: null }, // System predefined
        { userId },       // User custom
      ],
    },
    orderBy: [
      { userId: 'asc' }, // System first, then user's
      { name: 'asc' },
    ],
  });

  res.json({ success: true, categories });
}

export async function createCategory(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { name, icon, color, type, budgetLimit } = req.body;

  // Check if category name already exists for this user or in system
  const existing = await prisma.category.findFirst({
    where: {
      name: { equals: name },
      OR: [{ userId: null }, { userId }],
    },
  });

  if (existing) {
    res.status(409).json({ success: false, message: 'A category with this name already exists' });
    return;
  }

  const category = await prisma.category.create({
    data: {
      userId,
      name,
      icon,
      color,
      type,
      budgetLimit: budgetLimit ? parseFloat(budgetLimit) : null,
    },
  });

  res.status(201).json({
    success: true,
    message: 'Category created successfully',
    category,
  });
}

export async function updateCategory(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;
  const data = req.body;

  const category = await prisma.category.findFirst({
    where: { id, userId },
  });

  if (!category) {
    res.status(404).json({
      success: false,
      message: 'Category not found or you do not have permission to edit system categories',
    });
    return;
  }

  const updated = await prisma.category.update({
    where: { id },
    data,
  });

  res.json({ success: true, message: 'Category updated successfully', category: updated });
}

export async function deleteCategory(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  const category = await prisma.category.findFirst({
    where: { id, userId },
    include: {
      _count: {
        select: { transactions: true },
      },
    },
  });

  if (!category) {
    res.status(404).json({
      success: false,
      message: 'Category not found or you cannot delete system categories',
    });
    return;
  }

  if (category._count.transactions > 0) {
    res.status(400).json({
      success: false,
      message: `Cannot delete category with ${category._count.transactions} transactions. Please reassign transactions first.`,
    });
    return;
  }

  await prisma.category.delete({ where: { id } });

  res.json({ success: true, message: 'Category deleted successfully' });
}
