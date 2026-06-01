import mongoose from 'mongoose';

const payrollSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
    },
    employeeCode: { type: String, default: '' },
    fullName: { type: String, default: '' },
    phone: { type: String, default: null },
    email: { type: String, default: null },
    position: { type: String, default: '' },
    branchName: { type: String, default: '' },
    hourlyRateSnapshot: { type: Number, default: 0 },
    totalHours: { type: Number, default: 0 },
    workingDays: { type: Number, default: 0 },
    completedDays: { type: Number, default: 0 },
    lateCount: { type: Number, default: 0 },
    lateMinutes: { type: Number, default: 0 },
    missingCheckoutDays: { type: Number, default: 0 },
    attendanceIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Attendance' }],
    baseSalary: { type: Number, default: 0 },
    heldCurrentAmount: { type: Number, default: 0 },
    carryInHeldAmount: { type: Number, default: 0 },
    totalPenalty: { type: Number, default: 0 },
    totalFixedDeduction: { type: Number, default: 0 },
    totalOtherDeduction: { type: Number, default: 0 },
    totalBonus: { type: Number, default: 0 },
    totalDeductions: { type: Number, default: 0 },
    grossSalary: { type: Number, default: 0 },
    payableAmount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['draft', 'confirmed', 'paid'],
      default: 'draft',
    },
    calculatedAt: { type: Date, default: null },
    confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    confirmedAt: { type: Date, default: null },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    paidAt: { type: Date, default: null },
    payDate: { type: Date, default: null },
    note: { type: String, default: null },
  },
  { timestamps: true }
);

payrollSchema.index({ employeeId: 1, month: 1, year: 1 }, { unique: true });
payrollSchema.index({ branchId: 1, month: 1, year: 1 });
payrollSchema.index({ status: 1 });

export default mongoose.model('Payroll', payrollSchema);
