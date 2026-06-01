import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import branchScopeMiddleware from '../middleware/branchScope.js';
import ownerReadOnlyMiddleware from '../middleware/ownerReadOnly.js';
import {
  getPayrollAdjustments,
  createPayrollAdjustment,
  updatePayrollAdjustment,
  deletePayrollAdjustment,
} from '../controllers/payrollAdjustmentController.js';

const router = express.Router();

router.use(protect, ownerReadOnlyMiddleware);

router.get(
  '/',
  authorize('admin', 'owner', 'branch_manager'),
  branchScopeMiddleware,
  getPayrollAdjustments
);

router.post('/', authorize('admin'), createPayrollAdjustment);
router.put('/:id', authorize('admin'), updatePayrollAdjustment);
router.delete('/:id', authorize('admin'), deletePayrollAdjustment);

export default router;
