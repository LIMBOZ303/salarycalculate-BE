import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { avatarUploadMiddleware } from '../middleware/upload.js';
import { updateAvatar, deleteAvatar } from '../controllers/avatarController.js';

const router = express.Router();

router.use(protect);

router.patch('/me/avatar', avatarUploadMiddleware, updateAvatar);
router.delete('/me/avatar', deleteAvatar);

export default router;
