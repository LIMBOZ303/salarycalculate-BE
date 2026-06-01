import mongoose from 'mongoose';

const payrollAdjustmentSchema = new mongoose.Schema(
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
      default: null,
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
    type: {
      type: String,
      enum: ['penalty', 'fixed_deduction', 'bonus', 'other_deduction'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    note: {
      type: String,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

payrollAdjustmentSchema.index({ employeeId: 1, month: 1, year: 1 });
payrollAdjustmentSchema.index({ branchId: 1, month: 1, year: 1 });
payrollAdjustmentSchema.index({ type: 1 });

export default mongoose.model('PayrollAdjustment', payrollAdjustmentSchema);
