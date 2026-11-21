import { Router } from 'express';
import {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  transferBetweenAccounts,
  getAccountHistory,
  createAccountSchema,
  updateAccountSchema,
  transferSchema,
} from '../controllers/accountController.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', getAccounts);
router.post('/', validateRequest(createAccountSchema), createAccount);
router.put('/:id', validateRequest(updateAccountSchema), updateAccount);
router.delete('/:id', deleteAccount);
router.post('/transfer', validateRequest(transferSchema), transferBetweenAccounts);
router.get('/:id/history', getAccountHistory);

export default router;
