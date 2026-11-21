import { Router } from 'express';
import {
  getRecurringExpenses,
  createRecurringExpense,
  updateRecurringExpense,
  deleteRecurringExpense,
  processDueRecurring,
  createRecurringSchema,
  updateRecurringSchema,
} from '../controllers/recurringController.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', getRecurringExpenses);
router.post('/', validateRequest(createRecurringSchema), createRecurringExpense);
router.put('/:id', validateRequest(updateRecurringSchema), updateRecurringExpense);
router.delete('/:id', deleteRecurringExpense);
router.post('/:id/process', processDueRecurring);

export default router;
