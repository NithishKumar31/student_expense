import { Router } from 'express';
import { getInsights, askAssistant } from '../controllers/aiController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/insights', getInsights);
router.post('/chat', askAssistant);

export default router;
