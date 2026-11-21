import { Router } from 'express';
import {
  getBudgets,
  createBudget,
  updateBudget,
  deleteBudget,
  createBudgetSchema,
  updateBudgetSchema,
} from '../controllers/budgetController.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', getBudgets);
router.post('/', validateRequest(createBudgetSchema), createBudget);
router.put('/:id', validateRequest(updateBudgetSchema), updateBudget);
router.delete('/:id', deleteBudget);

export default router;
