import User from '../models/User.js';
import { cloudinary, validateCloudinaryConfig } from '../config/cloudinary.js';

const formatUserForAvatarResponse = (user) => ({
  _id: user._id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  status: user.status,
  avatarUrl: user.avatarUrl || '',
});

const uploadBufferToCloudinary = (buffer, userId) => {
  return new Promise((resolve, reject) => {
    const publicId = `user_${userId}_${Date.now()}`;

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'salarycalculate/avatars',
        public_id: publicId,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(result);
      }
    );

    stream.end(buffer);
  });
};

const deleteCloudinaryImage = async (publicId) => {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error('Cloudinary delete error:', error.message);
  }
};

/**
 * PATCH /api/users/me/avatar
 */
export const updateAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn ảnh đại diện',
        error: 'No file uploaded',
      });
    }

    if (!validateCloudinaryConfig()) {
      return res.status(503).json({
        success: false,
        message: 'Cloudinary chưa được cấu hình. Vui lòng liên hệ quản trị viên.',
        error: 'Cloudinary config missing',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản',
        error: 'User not found',
      });
    }

    const oldPublicId = user.avatarPublicId;

    let result;
    try {
      result = await uploadBufferToCloudinary(req.file.buffer, user._id);
    } catch (uploadError) {
      return res.status(500).json({
        success: false,
        message: 'Upload ảnh lên Cloudinary thất bại',
        error: uploadError.message,
      });
    }

    user.avatarUrl = result.secure_url;
    user.avatarPublicId = result.public_id;
    await user.save();

    if (oldPublicId && oldPublicId !== result.public_id) {
      await deleteCloudinaryImage(oldPublicId);
    }

    const userData = formatUserForAvatarResponse(user);

    return res.status(200).json({
      success: true,
      message: 'Cập nhật ảnh đại diện thành công',
      data: {
        user: userData,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Cập nhật ảnh đại diện thất bại',
      error: error.message,
    });
  }
};

/**
 * DELETE /api/users/me/avatar
 */
export const deleteAvatar = async (req, res) => {
  try {
    if (!validateCloudinaryConfig()) {
      return res.status(503).json({
        success: false,
        message: 'Cloudinary chưa được cấu hình. Vui lòng liên hệ quản trị viên.',
        error: 'Cloudinary config missing',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản',
        error: 'User not found',
      });
    }

    const oldPublicId = user.avatarPublicId;

    if (oldPublicId) {
      await deleteCloudinaryImage(oldPublicId);
    }

    user.avatarUrl = '';
    user.avatarPublicId = '';
    await user.save();

    const userData = formatUserForAvatarResponse(user);

    return res.status(200).json({
      success: true,
      message: 'Xóa ảnh đại diện thành công',
      data: {
        user: userData,
        avatarUrl: '',
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Xóa ảnh đại diện thất bại',
      error: error.message,
    });
  }
};
