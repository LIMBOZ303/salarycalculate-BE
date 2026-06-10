import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  getAllAssignments,
  getMyAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
} from '../controllers/employeeBranchAssignmentController.js';

const router = express.Router();

// Employee xem chi nhánh của mình
router.get('/me', protect, authorize('employee'), getMyAssignments);

// Admin/owner/branch_manager xem danh sách
router.get('/', protect, authorize('admin', 'owner', 'branch_manager'), getAllAssignments);

// Admin tạo assignment
router.post('/', protect, authorize('admin'), createAssignment);

// Admin cập nhật assignment
router.patch('/:id', protect, authorize('admin'), updateAssignment);

// Admin xóa mềm (set inactive)
router.delete('/:id', protect, authorize('admin'), deleteAssignment);

export default router;
