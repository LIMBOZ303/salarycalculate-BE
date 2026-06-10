import EmployeeAlias from '../models/EmployeeAlias.js';
import Employee from '../models/Employee.js';
import Branch from '../models/Branch.js';
import { normalizeText } from '../utils/normalizeText.js';
import { successResponse, errorResponse } from '../utils/response.js';

/**
 * GET /api/employee-aliases
 * Quyền: admin, owner (tất cả), branch_manager (theo branchId của mình)
 */
export const getAllAliases = async (req, res) => {
  try {
    const { employeeId, branchId, alias, normalizedAlias: normalizedQuery } = req.query;
    const filter = {};

    if (req.user.role === 'branch_manager') {
      if (!req.user.branchId) {
        return errorResponse(res, 'Bạn chưa được gán chi nhánh', 403, 'No branch assigned');
      }
      filter.branchId = req.user.branchId;
    } else {
      if (branchId) filter.branchId = branchId;
    }

    if (employeeId) filter.employeeId = employeeId;
    if (normalizedQuery) filter.normalizedAlias = normalizedQuery;
    if (alias) {
      // Tìm theo alias gốc (case insensitive)
      filter.alias = { $regex: alias, $options: 'i' };
    }

    const aliases = await EmployeeAlias.find(filter)
      .populate('employeeId', 'fullName employeeCode status')
      .populate('branchId', 'name address')
      .populate('createdBy', 'fullName email')
      .populate('updatedBy', 'fullName email')
      .sort({ createdAt: -1 });

    return successResponse(res, { aliases }, 'Lấy danh sách alias thành công');
  } catch (error) {
    return errorResponse(res, 'Lấy danh sách alias thất bại', 500, error.message);
  }
};

/**
 * POST /api/employee-aliases
 * Quyền: admin
 */
export const createAlias = async (req, res) => {
  try {
    const { employeeId, branchId, alias, source = 'zalo', note = '' } = req.body;

    if (!employeeId || !alias) {
      return errorResponse(res, 'employeeId và alias là bắt buộc', 400, 'Validation failed');
    }

    // Validate employee
    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return errorResponse(res, 'Không tìm thấy nhân viên', 404, 'Employee not found');
    }

    // Validate branch nếu có
    if (branchId) {
      const branch = await Branch.findById(branchId);
      if (!branch) {
        return errorResponse(res, 'Không tìm thấy chi nhánh', 404, 'Branch not found');
      }
    }

    // Normalize alias
    const normalized = normalizeText(alias);
    if (!normalized) {
      return errorResponse(res, 'Alias không hợp lệ sau khi chuẩn hóa', 400, 'Invalid alias');
    }

    // Kiểm tra duplicate (normalizedAlias + branchId)
    const duplicateFilter = { normalizedAlias: normalized };
    if (branchId) {
      duplicateFilter.branchId = branchId;
    } else {
      duplicateFilter.branchId = null;
    }

    const existing = await EmployeeAlias.findOne(duplicateFilter);
    if (existing) {
      return errorResponse(
        res,
        `Alias "${normalized}" đã tồn tại${branchId ? ' cho chi nhánh này' : ' (global)'}`,
        400,
        'Duplicate alias'
      );
    }

    const aliasDoc = await EmployeeAlias.create({
      employeeId,
      branchId: branchId || null,
      alias: alias.trim(),
      normalizedAlias: normalized,
      source,
      note,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    return successResponse(res, { alias: aliasDoc }, 'Tạo alias thành công', 201);
  } catch (error) {
    if (error.code === 11000) {
      return errorResponse(res, 'Alias đã tồn tại (duplicate index)', 400, 'Duplicate alias');
    }
    return errorResponse(res, 'Tạo alias thất bại', 500, error.message);
  }
};

/**
 * PATCH /api/employee-aliases/:id
 * Quyền: admin
 */
export const updateAlias = async (req, res) => {
  try {
    const aliasDoc = await EmployeeAlias.findById(req.params.id);
    if (!aliasDoc) {
      return errorResponse(res, 'Không tìm thấy alias', 404, 'Alias not found');
    }

    const { alias, branchId, source, note } = req.body;

    if (alias !== undefined) {
      const normalized = normalizeText(alias);
      if (!normalized) {
        return errorResponse(res, 'Alias không hợp lệ sau khi chuẩn hóa', 400, 'Invalid alias');
      }
      aliasDoc.alias = alias.trim();
      aliasDoc.normalizedAlias = normalized;
    }

    if (branchId !== undefined) {
      // Nếu branchId được thay đổi thì validate
      if (branchId) {
        const branch = await Branch.findById(branchId);
        if (!branch) {
          return errorResponse(res, 'Không tìm thấy chi nhánh', 404, 'Branch not found');
        }
      }
      aliasDoc.branchId = branchId || null;
    }

    if (source !== undefined) aliasDoc.source = source;
    if (note !== undefined) aliasDoc.note = note;
    aliasDoc.updatedBy = req.user._id;

    await aliasDoc.save();

    return successResponse(res, { alias: aliasDoc }, 'Cập nhật alias thành công');
  } catch (error) {
    if (error.code === 11000) {
      return errorResponse(res, 'Alias đã tồn tại (duplicate index)', 400, 'Duplicate alias');
    }
    return errorResponse(res, 'Cập nhật alias thất bại', 500, error.message);
  }
};

/**
 * DELETE /api/employee-aliases/:id
 * Quyền: admin
 * Hard delete (alias chỉ là dữ liệu hỗ trợ match tên)
 */
export const deleteAlias = async (req, res) => {
  try {
    const aliasDoc = await EmployeeAlias.findById(req.params.id);
    if (!aliasDoc) {
      return errorResponse(res, 'Không tìm thấy alias', 404, 'Alias not found');
    }

    await aliasDoc.deleteOne();

    return successResponse(res, { alias: aliasDoc }, 'Đã xóa alias thành công');
  } catch (error) {
    return errorResponse(res, 'Xóa alias thất bại', 500, error.message);
  }
};

/**
 * GET /api/employee-aliases/match
 * Quyền: admin, owner, branch_manager
 * Query: alias (required), branchId (optional)
 * Logic: normalize alias, tìm khớp, nếu có branchId thì ưu tiên branch đó, fallback global
 */
export const matchAlias = async (req, res) => {
  try {
    const { alias, branchId } = req.query;

    if (!alias) {
      return errorResponse(res, 'Tham số alias là bắt buộc', 400, 'Missing alias');
    }

    const normalized = normalizeText(alias);
    if (!normalized) {
      return errorResponse(res, 'Alias không hợp lệ sau khi chuẩn hóa', 400, 'Invalid alias');
    }

    let matched = null;

    if (branchId) {
      // Ưu tiên tìm theo branchId trước
      matched = await EmployeeAlias.findOne({ normalizedAlias: normalized, branchId })
        .populate('employeeId', 'fullName employeeCode hourlyRate status branchId');

      // Fallback sang global nếu không tìm thấy
      if (!matched) {
        matched = await EmployeeAlias.findOne({ normalizedAlias: normalized, branchId: null })
          .populate('employeeId', 'fullName employeeCode hourlyRate status branchId');
      }
    } else {
      // Không có branchId, tìm global trước, sau đó bất kỳ
      matched = await EmployeeAlias.findOne({ normalizedAlias: normalized, branchId: null })
        .populate('employeeId', 'fullName employeeCode hourlyRate status branchId');

      if (!matched) {
        matched = await EmployeeAlias.findOne({ normalizedAlias: normalized })
          .populate('employeeId', 'fullName employeeCode hourlyRate status branchId');
      }
    }

    if (!matched) {
      return successResponse(
        res,
        { matched: null, normalizedAlias: normalized },
        'Không tìm thấy nhân viên khớp với alias'
      );
    }

    return successResponse(
      res,
      {
        matched: {
          alias: matched,
          employee: matched.employeeId,
          normalizedAlias: normalized,
        },
      },
      'Tìm thấy nhân viên khớp alias'
    );
  } catch (error) {
    return errorResponse(res, 'Match alias thất bại', 500, error.message);
  }
};
