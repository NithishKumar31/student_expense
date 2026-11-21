import { Router } from 'express';
import {
  getChallenges,
  startChallenge,
  cancelChallenge,
  startChallengeSchema,
} from '../controllers/challengeController.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', getChallenges);
router.post('/start', validateRequest(startChallengeSchema), startChallenge);
router.delete('/:id', cancelChallenge);

export default router;
