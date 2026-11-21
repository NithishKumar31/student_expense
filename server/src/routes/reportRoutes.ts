import { Router } from 'express';
import { getReports, exportExcel, exportPdf } from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', getReports);
router.get('/export/excel', exportExcel);
router.get('/export/pdf', exportPdf);

export default router;
