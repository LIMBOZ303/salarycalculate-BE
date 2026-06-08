import multer from 'multer';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
    return;
  }
  cb(new Error('Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP'), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE },
});

export const uploadAvatar = upload.single('avatar');

export const handleUploadError = (err, req, res, next) => {
  if (!err) {
    return next();
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'Ảnh không được vượt quá 5MB',
        error: err.message,
      });
    }

    return res.status(400).json({
      success: false,
      message: 'Upload ảnh thất bại',
      error: err.message,
    });
  }

  return res.status(400).json({
    success: false,
    message: err.message || 'Upload ảnh thất bại',
    error: err.message,
  });
};

export const avatarUploadMiddleware = (req, res, next) => {
  uploadAvatar(req, res, (err) => {
    if (err) {
      return handleUploadError(err, req, res, next);
    }
    next();
  });
};
