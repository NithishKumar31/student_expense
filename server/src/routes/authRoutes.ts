import { Router } from 'express';
import {
  signup,
  login,
  getMe,
  resetPassword,
  updatePreferences,
  signupSchema,
  loginSchema,
  resetPasswordSchema,
  updatePreferencesSchema,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.post('/signup', validateRequest(signupSchema), signup);
router.post('/login', validateRequest(loginSchema), login);
router.post('/reset-password', validateRequest(resetPasswordSchema), resetPassword);
router.get('/me', authenticate, getMe);
router.patch('/preferences', authenticate, validateRequest(updatePreferencesSchema), updatePreferences);

export default router;
