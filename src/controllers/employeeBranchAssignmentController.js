import EmployeeBranchAssignment from '../models/EmployeeBranchAssignment.js';
import Employee from '../models/Employee.js';
import Branch from '../models/Branch.js';
import { successResponse, errorResponse } from '../utils/response.js';

/**
 * Lấy dateKey dạng YYYY-MM-DD từ ngày
 */
const toDateKey = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().slice(0, 10);
};

/**
 * GET /api/employee-branch-assignments
 * Quyền: admin, owner (xem tất cả), branch_manager (chỉ chi nhánh của mình)
 */
export const getAllAssignments = async (req, res) => {
  try {
    const { employeeId, branchId, status } = req.query;
    const filter = {};

    if (req.user.role === 'branch_manager') {
      // branch_manager chỉ xem assignment thuộc chi nhánh họ quản lý
      if (!req.user.branchId) {
        return errorResponse(res, 'Bạn chưa được gán chi nhánh', 403, 'No branch assigned');
      }
      filter.branchId = req.user.branchId;
    } else {
      // admin hoặc owner xem theo filter
      if (branchId) filter.branchId = branchId;
    }

    if (employeeId) filter.employeeId = employeeId;
    if (status) filter.status = status;

    const assignments = await EmployeeBranchAssignment.find(filter)
      .populate('employeeId', 'fullName employeeCode hourlyRate status')
      .populate('userId', 'fullName email role status avatarUrl')
      .populate('branchId', 'name address isActive phone')
      .populate('createdBy', 'fullName email')
      .populate('updatedBy', 'fullName email')
      .sort({ createdAt: -1 });

    return successResponse(res, { assignments }, 'Lấy danh sách assignment thành công');
  } catch (error) {
    return errorResponse(res, 'Lấy danh sách assignment thất bại', 500, error.message);
  }
};

/**
 * GET /api/employee-branch-assignments/me
 * Quyền: employee
 * Trả về danh sách chi nhánh đang active của chính nhân viên đó
 */
export const getMyAssignments = async (req, res) => {
  try {
    // Tìm Employee theo userId
    const employee = await Employee.findOne({ userId: req.user._id });
    if (!employee) {
      return errorResponse(res, 'Chưa có hồ sơ nhân sự', 404, 'Employee not found');
    }

    const assignments = await EmployeeBranchAssignment.find({
      employeeId: employee._id,
      status: 'active',
    })
      .populate('branchId', 'name address phone latitude longitude isActive')
      .sort({ isPrimary: -1, createdAt: -1 });

    return successResponse(res, { assignments }, 'Lấy danh sách chi nhánh làm việc thành công');
  } catch (error) {
    return errorResponse(res, 'Lấy danh sách chi nhánh thất bại', 500, error.message);
  }
};

/**
 * POST /api/employee-branch-assignments
 * Quyền: admin
 */
export const createAssignment = async (req, res) => {
  try {
    const { employeeId, branchId, isPrimary = false, startDateKey, endDateKey, note = '' } = req.body;

    if (!employeeId || !branchId) {
      return errorResponse(res, 'employeeId và branchId là bắt buộc', 400, 'Validation failed');
    }

    // Validate employee
    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return errorResponse(res, 'Không tìm thấy nhân viên', 404, 'Employee not found');
    }

    // Validate branch
    const branch = await Branch.findById(branchId);
    if (!branch) {
      return errorResponse(res, 'Không tìm thấy chi nhánh', 404, 'Branch not found');
    }

    // Lấy userId từ employee
    const userId = employee.userId;

    // Kiểm tra assignment đã tồn tại chưa
    const existing = await EmployeeBranchAssignment.findOne({ employeeId, branchId });

    if (existing) {
      // Nếu đã tồn tại (kể cả inactive) thì update lại
      existing.status = 'active';
      if (isPrimary !== undefined) existing.isPrimary = isPrimary;
      if (startDateKey !== undefined) existing.startDateKey = startDateKey;
      if (endDateKey !== undefined) existing.endDateKey = endDateKey;
      if (note !== undefined) existing.note = note;
      existing.updatedBy = req.user._id;
      await existing.save();

      // Nếu set isPrimary = true, bỏ primary của các assignment khác
      if (existing.isPrimary) {
        await EmployeeBranchAssignment.updateMany(
          { employeeId, _id: { $ne: existing._id } },
          { $set: { isPrimary: false } }
        );
      }

      return successResponse(res, { assignment: existing }, 'Cập nhật assignment thành công (đã tồn tại)');
    }

    // Nếu set isPrimary = true, unset primary của các assignment khác
    if (isPrimary) {
      await EmployeeBranchAssignment.updateMany(
        { employeeId },
        { $set: { isPrimary: false } }
      );
    }

    const assignment = await EmployeeBranchAssignment.create({
      employeeId,
      userId,
      branchId,
      isPrimary,
      status: 'active',
      startDateKey: startDateKey || toDateKey(new Date()),
      endDateKey: endDateKey || null,
      note,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    return successResponse(res, { assignment }, 'Tạo assignment thành công', 201);
  } catch (error) {
    return errorResponse(res, 'Tạo assignment thất bại', 500, error.message);
  }
};

/**
 * PATCH /api/employee-branch-assignments/:id
 * Quyền: admin
 */
export const updateAssignment = async (req, res) => {
  try {
    const assignment = await EmployeeBranchAssignment.findById(req.params.id);
    if (!assignment) {
      return errorResponse(res, 'Không tìm thấy assignment', 404, 'Assignment not found');
    }

    const { isPrimary, status, startDateKey, endDateKey, note } = req.body;

    if (isPrimary !== undefined) assignment.isPrimary = isPrimary;
    if (status !== undefined) assignment.status = status;
    if (startDateKey !== undefined) assignment.startDateKey = startDateKey;
    if (endDateKey !== undefined) assignment.endDateKey = endDateKey;
    if (note !== undefined) assignment.note = note;
    assignment.updatedBy = req.user._id;

    await assignment.save();

    // Pre-save hook đã xử lý isPrimary nhưng ta cũng đảm bảo thêm
    if (assignment.isPrimary) {
      await EmployeeBranchAssignment.updateMany(
        { employeeId: assignment.employeeId, _id: { $ne: assignment._id } },
        { $set: { isPrimary: false } }
      );
    }

    return successResponse(res, { assignment }, 'Cập nhật assignment thành công');
  } catch (error) {
    return errorResponse(res, 'Cập nhật assignment thất bại', 500, error.message);
  }
};

/**
 * DELETE /api/employee-branch-assignments/:id
 * Quyền: admin
 * Soft delete: set status = inactive
 */
export const deleteAssignment = async (req, res) => {
  try {
    const assignment = await EmployeeBranchAssignment.findById(req.params.id);
    if (!assignment) {
      return errorResponse(res, 'Không tìm thấy assignment', 404, 'Assignment not found');
    }

    assignment.status = 'inactive';
    // Nếu chưa có endDateKey thì set hôm nay
    if (!assignment.endDateKey) {
      assignment.endDateKey = toDateKey(new Date());
    }
    assignment.updatedBy = req.user._id;
    await assignment.save();

    return successResponse(res, { assignment }, 'Đã vô hiệu hóa assignment');
  } catch (error) {
    return errorResponse(res, 'Vô hiệu hóa assignment thất bại', 500, error.message);
  }
};
