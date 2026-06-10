import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  getAllAliases,
  createAlias,
  updateAlias,
  deleteAlias,
  matchAlias,
} from '../controllers/employeeAliasController.js';

const router = express.Router();

// Match alias (phục vụ import Zalo - đặt trước /:id để không xung đột)
router.get('/match', protect, authorize('admin', 'owner', 'branch_manager'), matchAlias);

// List aliases
router.get('/', protect, authorize('admin', 'owner', 'branch_manager'), getAllAliases);

// Tạo alias
router.post('/', protect, authorize('admin'), createAlias);

// Cập nhật alias
router.patch('/:id', protect, authorize('admin'), updateAlias);

// Xóa alias (hard delete)
router.delete('/:id', protect, authorize('admin'), deleteAlias);

export default router;
