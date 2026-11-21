import { Router } from 'express';
import { createBackup, restoreBackup, getBackupRecords } from '../controllers/backupController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/export', createBackup);
router.post('/restore', restoreBackup);
router.get('/records', getBackupRecords);

export default router;
