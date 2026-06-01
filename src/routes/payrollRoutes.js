import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import branchScopeMiddleware from '../middleware/branchScope.js';
import ownerReadOnlyMiddleware from '../middleware/ownerReadOnly.js';
import {
  getPayrolls,
  getPayrollById,
  getMyPayroll,
  getMonthlySummary,
  calculatePayrolls,
  confirmPayroll,
  payPayroll,
  updatePayroll,
  deletePayroll,
} from '../controllers/payrollController.js';

const router = express.Router();

router.use(protect, ownerReadOnlyMiddleware);

router.get(
  '/summary/monthly',
  authorize('admin', 'owner', 'branch_manager'),
  branchScopeMiddleware,
  getMonthlySummary
);

router.get('/me', authorize('employee'), getMyPayroll);

router.get(
  '/',
  authorize('admin', 'owner', 'branch_manager'),
  branchScopeMiddleware,
  getPayrolls
);

router.post('/calculate', authorize('admin'), calculatePayrolls);

router.get(
  '/:id',
  authorize('admin', 'owner', 'branch_manager', 'employee'),
  getPayrollById
);

router.post('/:id/confirm', authorize('admin'), confirmPayroll);
router.post('/:id/pay', authorize('admin'), payPayroll);
router.put('/:id', authorize('admin'), updatePayroll);
router.delete('/:id', authorize('admin'), deletePayroll);

export default router;
