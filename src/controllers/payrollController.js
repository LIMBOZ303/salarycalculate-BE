import Payroll from '../models/Payroll.js';
import PayrollAdjustment from '../models/PayrollAdjustment.js';
import Employee from '../models/Employee.js';
import Branch from '../models/Branch.js';
import Attendance from '../models/Attendance.js';
import { successResponse, errorResponse } from '../utils/response.js';
import {
  getPayrollMonthRange,
  filterAttendancesForMonth,
  calculateAttendanceSummary,
  calculatePayrollAmount,
  getPayDate,
  getPreviousMonthYear,
} from '../utils/payrollCalculator.js';

const getEmployeeForUser = async (userId) => Employee.findOne({ userId });

const buildListFilter = (req) => {
  const filter = { ...req.branchFilter };
  const { month, year, branchId, employeeId, status } = req.query;

  if (month) filter.month = parseInt(month, 10);
  if (year) filter.year = parseInt(year, 10);
  if (status) filter.status = status;

  if (employeeId) {
    filter.employeeId = employeeId;
  } else if (branchId && (req.user.role === 'admin' || req.user.role === 'owner')) {
    filter.branchId = branchId;
  }

  return filter;
};

const canAccessPayroll = async (req, payroll) => {
  if (!payroll) return { ok: false, status: 404, message: 'Không tìm thấy bảng lương' };

  if (req.user.role === 'admin' || req.user.role === 'owner') {
    return { ok: true };
  }

  if (req.user.role === 'branch_manager') {
    if (!req.user.branchId) {
      return { ok: false, status: 403, message: 'Bạn chưa được gán chi nhánh' };
    }
    if (String(payroll.branchId) !== String(req.user.branchId)) {
      return { ok: false, status: 403, message: 'Không có quyền xem bảng lương này' };
    }
    return { ok: true };
  }

  if (req.user.role === 'employee') {
    const employee = await getEmployeeForUser(req.user._id);
    if (!employee || String(payroll.employeeId) !== String(employee._id)) {
      return { ok: false, status: 403, message: 'Không có quyền xem bảng lương này' };
    }
    return { ok: true };
  }

  return { ok: false, status: 403, message: 'Không có quyền' };
};

export const getPayrolls = async (req, res) => {
  try {
    const filter = buildListFilter(req);
    const payrolls = await Payroll.find(filter)
      .sort({ branchName: 1, fullName: 1 })
      .lean();

    return successResponse(res, { payrolls, count: payrolls.length });
  } catch (error) {
    return errorResponse(res, 'Lỗi lấy danh sách bảng lương', 500, error.message);
  }
};

export const getPayrollById = async (req, res) => {
  try {
    const payroll = await Payroll.findById(req.params.id);
    const access = await canAccessPayroll(req, payroll);
    if (!access.ok) {
      return errorResponse(res, access.message, access.status);
    }
    return successResponse(res, { payroll });
  } catch (error) {
    return errorResponse(res, 'Lỗi lấy chi tiết bảng lương', 500, error.message);
  }
};

export const getMyPayroll = async (req, res) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) {
      return errorResponse(res, 'Vui lòng cung cấp month và year', 400);
    }

    const employee = await getEmployeeForUser(req.user._id);
    if (!employee) {
      return errorResponse(res, 'Không tìm thấy hồ sơ nhân viên', 404);
    }

    const payroll = await Payroll.findOne({
      employeeId: employee._id,
      month: parseInt(month, 10),
      year: parseInt(year, 10),
    });

    if (!payroll) {
      return errorResponse(res, 'Chưa có bảng lương cho kỳ này', 404);
    }

    return successResponse(res, { payroll });
  } catch (error) {
    return errorResponse(res, 'Lỗi lấy bảng lương', 500, error.message);
  }
};

export const getMonthlySummary = async (req, res) => {
  try {
    const { month, year, branchId } = req.query;
    if (!month || !year) {
      return errorResponse(res, 'Vui lòng cung cấp month và year', 400);
    }

    const filter = {
      month: parseInt(month, 10),
      year: parseInt(year, 10),
      ...req.branchFilter,
    };

    if (branchId && (req.user.role === 'admin' || req.user.role === 'owner')) {
      filter.branchId = branchId;
    }

    const payrolls = await Payroll.find(filter).lean();

    const summary = {
      totalBaseSalary: 0,
      totalPayable: 0,
      totalHeld: 0,
      totalDeductions: 0,
      totalBonus: 0,
      totalEmployees: payrolls.length,
      confirmedCount: 0,
      paidCount: 0,
      draftCount: 0,
      byBranch: {},
    };

    for (const p of payrolls) {
      summary.totalBaseSalary += p.baseSalary || 0;
      summary.totalPayable += p.payableAmount || 0;
      summary.totalHeld += p.heldCurrentAmount || 0;
      summary.totalDeductions += p.totalDeductions || 0;
      summary.totalBonus += p.totalBonus || 0;

      if (p.status === 'confirmed') summary.confirmedCount += 1;
      else if (p.status === 'paid') summary.paidCount += 1;
      else summary.draftCount += 1;

      const key = String(p.branchId);
      if (!summary.byBranch[key]) {
        summary.byBranch[key] = {
          branchId: p.branchId,
          branchName: p.branchName,
          count: 0,
          totalBaseSalary: 0,
          totalPayable: 0,
          totalHeld: 0,
        };
      }
      const b = summary.byBranch[key];
      b.count += 1;
      b.totalBaseSalary += p.baseSalary || 0;
      b.totalPayable += p.payableAmount || 0;
      b.totalHeld += p.heldCurrentAmount || 0;
    }

    summary.byBranch = Object.values(summary.byBranch);
    summary.totalBaseSalary = Math.round(summary.totalBaseSalary);
    summary.totalPayable = Math.round(summary.totalPayable);
    summary.totalHeld = Math.round(summary.totalHeld);
    summary.totalDeductions = Math.round(summary.totalDeductions);
    summary.totalBonus = Math.round(summary.totalBonus);

    return successResponse(res, summary);
  } catch (error) {
    return errorResponse(res, 'Lỗi lấy tổng hợp lương', 500, error.message);
  }
};

const computePayrollForEmployee = async (employee, branch, month, year) => {
  const { startDate, endDate } = getPayrollMonthRange(month, year);

  const rawAttendances = await Attendance.find({
    employeeId: employee._id,
    date: { $gte: startDate, $lte: endDate },
  }).lean();

  const attendances = filterAttendancesForMonth(rawAttendances, month, year);
  const attendanceSummary = calculateAttendanceSummary(attendances, employee.hourlyRate);

  const adjustments = await PayrollAdjustment.find({
    employeeId: employee._id,
    month: parseInt(month, 10),
    year: parseInt(year, 10),
    isActive: true,
  }).lean();

  const prev = getPreviousMonthYear(month, year);
  const prevPayroll = await Payroll.findOne({
    employeeId: employee._id,
    month: prev.month,
    year: prev.year,
  }).lean();

  const carryInHeldAmount = prevPayroll?.heldCurrentAmount || 0;

  const amounts = calculatePayrollAmount({
    baseSalary: attendanceSummary.baseSalary,
    heldCurrentAmount: attendanceSummary.heldCurrentAmount,
    carryInHeldAmount,
    adjustments,
  });

  return {
    employeeId: employee._id,
    userId: employee.userId,
    branchId: employee.branchId,
    month: parseInt(month, 10),
    year: parseInt(year, 10),
    employeeCode: employee.employeeCode,
    fullName: employee.fullName,
    phone: employee.phone,
    email: employee.email,
    position: employee.position,
    branchName: branch?.name || '',
    hourlyRateSnapshot: employee.hourlyRate,
    ...attendanceSummary,
    carryInHeldAmount,
    ...amounts,
    status: 'draft',
    calculatedAt: new Date(),
    payDate: getPayDate(month, year),
  };
};

export const calculatePayrolls = async (req, res) => {
  try {
    const { month, year, branchId, employeeId, recalculate = false } = req.body;

    if (!month || !year) {
      return errorResponse(res, 'Vui lòng cung cấp tháng và năm', 400);
    }

    const empFilter = { status: 'active' };
    if (branchId) empFilter.branchId = branchId;
    if (employeeId) empFilter._id = employeeId;

    const employees = await Employee.find(empFilter);
    const results = [];
    const skipped = [];

    for (const emp of employees) {
      const existing = await Payroll.findOne({
        employeeId: emp._id,
        month: parseInt(month, 10),
        year: parseInt(year, 10),
      });

      if (existing && ['confirmed', 'paid'].includes(existing.status)) {
        skipped.push({ employeeId: emp._id, reason: 'already_confirmed_or_paid' });
        continue;
      }

      if (existing && !recalculate && existing.status === 'draft') {
        skipped.push({ employeeId: emp._id, reason: 'draft_exists_use_recalculate' });
        continue;
      }

      const branch = await Branch.findById(emp.branchId).lean();
      const payrollData = await computePayrollForEmployee(emp, branch, month, year);

      const payroll = await Payroll.findOneAndUpdate(
        { employeeId: emp._id, month: parseInt(month, 10), year: parseInt(year, 10) },
        payrollData,
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      results.push(payroll);
    }

    return successResponse(
      res,
      { count: results.length, payrolls: results, skipped },
      `Đã tính lương cho ${results.length} nhân viên`
    );
  } catch (error) {
    return errorResponse(res, 'Lỗi tính lương', 500, error.message);
  }
};

export const confirmPayroll = async (req, res) => {
  try {
    const payroll = await Payroll.findById(req.params.id);
    if (!payroll) {
      return errorResponse(res, 'Không tìm thấy bảng lương', 404);
    }
    if (payroll.status !== 'draft') {
      return errorResponse(res, 'Chỉ có thể chốt bảng lương ở trạng thái draft', 400);
    }

    payroll.status = 'confirmed';
    payroll.confirmedBy = req.user._id;
    payroll.confirmedAt = new Date();
    await payroll.save();

    return successResponse(res, { payroll }, 'Đã chốt bảng lương');
  } catch (error) {
    return errorResponse(res, 'Lỗi chốt lương', 500, error.message);
  }
};

export const payPayroll = async (req, res) => {
  try {
    const payroll = await Payroll.findById(req.params.id);
    if (!payroll) {
      return errorResponse(res, 'Không tìm thấy bảng lương', 404);
    }
    if (payroll.status !== 'confirmed') {
      return errorResponse(res, 'Chỉ có thể thanh toán bảng lương đã chốt', 400);
    }

    payroll.status = 'paid';
    payroll.paidBy = req.user._id;
    payroll.paidAt = req.body.paidAt ? new Date(req.body.paidAt) : new Date();
    if (req.body.note != null) payroll.note = req.body.note;
    await payroll.save();

    return successResponse(res, { payroll }, 'Đã đánh dấu đã thanh toán');
  } catch (error) {
    return errorResponse(res, 'Lỗi đánh dấu thanh toán', 500, error.message);
  }
};

export const updatePayroll = async (req, res) => {
  try {
    const payroll = await Payroll.findById(req.params.id);
    if (!payroll) {
      return errorResponse(res, 'Không tìm thấy bảng lương', 404);
    }

    if (payroll.status === 'draft') {
      if (req.body.note != null) payroll.note = req.body.note;
    } else if (req.body.note != null) {
      payroll.note = req.body.note;
    } else {
      return errorResponse(res, 'Không thể sửa bảng lương đã chốt/thanh toán', 400);
    }

    await payroll.save();
    return successResponse(res, { payroll }, 'Cập nhật bảng lương thành công');
  } catch (error) {
    return errorResponse(res, 'Lỗi cập nhật bảng lương', 500, error.message);
  }
};

export const deletePayroll = async (req, res) => {
  try {
    const payroll = await Payroll.findById(req.params.id);
    if (!payroll) {
      return errorResponse(res, 'Không tìm thấy bảng lương', 404);
    }
    if (payroll.status !== 'draft') {
      return errorResponse(res, 'Chỉ có thể xóa bảng lương draft', 400);
    }

    await payroll.deleteOne();
    return successResponse(res, null, 'Đã xóa bảng lương');
  } catch (error) {
    return errorResponse(res, 'Lỗi xóa bảng lương', 500, error.message);
  }
};
