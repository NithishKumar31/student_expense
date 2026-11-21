import { Router } from 'express';
import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  parseVoice,
  createTransactionSchema,
  updateTransactionSchema,
  voiceParseSchema,
} from '../controllers/transactionController.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', getTransactions);
router.post('/', validateRequest(createTransactionSchema), createTransaction);
router.post('/parse-voice', validateRequest(voiceParseSchema), parseVoice);
router.put('/:id', validateRequest(updateTransactionSchema), updateTransaction);
router.delete('/:id', deleteTransaction);

export default router;
