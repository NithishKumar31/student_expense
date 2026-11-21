import { Router } from 'express';
import {
  getSavingsGoals,
  createSavingsGoal,
  updateSavingsGoal,
  contributeToGoal,
  deleteSavingsGoal,
  createSavingsGoalSchema,
  updateSavingsGoalSchema,
  contributeGoalSchema,
} from '../controllers/savingsGoalController.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', getSavingsGoals);
router.post('/', validateRequest(createSavingsGoalSchema), createSavingsGoal);
router.put('/:id', validateRequest(updateSavingsGoalSchema), updateSavingsGoal);
router.post('/:id/contribute', validateRequest(contributeGoalSchema), contributeToGoal);
router.delete('/:id', deleteSavingsGoal);

export default router;
