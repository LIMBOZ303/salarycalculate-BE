import PayrollAdjustment from '../models/PayrollAdjustment.js';
import Employee from '../models/Employee.js';
import { successResponse, errorResponse } from '../utils/response.js';

const buildFilter = (req) => {
  const filter = { isActive: true, ...req.branchFilter };
  const { month, year, employeeId, branchId, type } = req.query;

  if (month) filter.month = parseInt(month, 10);
  if (year) filter.year = parseInt(year, 10);
  if (employeeId) filter.employeeId = employeeId;
  if (type) filter.type = type;

  if (branchId && (req.user.role === 'admin' || req.user.role === 'owner')) {
    filter.branchId = branchId;
  }

  return filter;
};

export const getPayrollAdjustments = async (req, res) => {
  try {
    const adjustments = await PayrollAdjustment.find(buildFilter(req))
      .sort({ createdAt: -1 })
      .populate('employeeId', 'fullName employeeCode')
      .lean();

    return successResponse(res, { adjustments, count: adjustments.length });
  } catch (error) {
    return errorResponse(res, 'Lỗi lấy danh sách điều chỉnh lương', 500, error.message);
  }
};

export const createPayrollAdjustment = async (req, res) => {
  try {
    const { employeeId, month, year, type, amount, reason, note } = req.body;

    if (!employeeId || !month || !year || !type || amount == null || !reason?.trim()) {
      return errorResponse(res, 'Thiếu thông tin bắt buộc', 400);
    }

    if (Number(amount) < 0) {
      return errorResponse(res, 'Số tiền không được âm', 400);
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return errorResponse(res, 'Không tìm thấy nhân viên', 404);
    }

    const adjustment = await PayrollAdjustment.create({
      employeeId: employee._id,
      userId: employee.userId,
      branchId: employee.branchId,
      month: parseInt(month, 10),
      year: parseInt(year, 10),
      type,
      amount: Number(amount),
      reason: reason.trim(),
      note: note || null,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    return successResponse(res, { adjustment }, 'Tạo điều chỉnh lương thành công', 201);
  } catch (error) {
    return errorResponse(res, 'Lỗi tạo điều chỉnh lương', 500, error.message);
  }
};

export const updatePayrollAdjustment = async (req, res) => {
  try {
    const adjustment = await PayrollAdjustment.findById(req.params.id);
    if (!adjustment || !adjustment.isActive) {
      return errorResponse(res, 'Không tìm thấy điều chỉnh', 404);
    }

    const { type, amount, reason, note } = req.body;
    if (type != null) adjustment.type = type;
    if (amount != null) {
      if (Number(amount) < 0) {
        return errorResponse(res, 'Số tiền không được âm', 400);
      }
      adjustment.amount = Number(amount);
    }
    if (reason != null) adjustment.reason = reason.trim();
    if (note !== undefined) adjustment.note = note;
    adjustment.updatedBy = req.user._id;

    await adjustment.save();
    return successResponse(res, { adjustment }, 'Cập nhật điều chỉnh thành công');
  } catch (error) {
    return errorResponse(res, 'Lỗi cập nhật điều chỉnh', 500, error.message);
  }
};

export const deletePayrollAdjustment = async (req, res) => {
  try {
    const adjustment = await PayrollAdjustment.findById(req.params.id);
    if (!adjustment || !adjustment.isActive) {
      return errorResponse(res, 'Không tìm thấy điều chỉnh', 404);
    }

    adjustment.isActive = false;
    adjustment.updatedBy = req.user._id;
    await adjustment.save();

    return successResponse(res, { adjustment }, 'Đã xóa điều chỉnh lương');
  } catch (error) {
    return errorResponse(res, 'Lỗi xóa điều chỉnh', 500, error.message);
  }
};
