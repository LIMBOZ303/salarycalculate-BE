import mongoose from 'mongoose';

const employeeAliasSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: [true, 'Nhân viên là bắt buộc'],
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      default: null, // Optional, if null it means global alias
    },
    alias: {
      type: String,
      required: [true, 'Alias là bắt buộc'],
      trim: true,
    },
    normalizedAlias: {
      type: String,
      required: [true, 'Normalized alias là bắt buộc'],
      trim: true,
    },
    source: {
      type: String,
      enum: ['zalo', 'manual', 'import'],
      default: 'zalo',
    },
    note: {
      type: String,
      default: '',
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
  },
  {
    timestamps: true,
  }
);

// Indexes
// Sparse true allows multiple null branchId values with the same normalizedAlias
employeeAliasSchema.index(
  { normalizedAlias: 1, branchId: 1 },
  { unique: true, partialFilterExpression: { branchId: { $type: 'objectId' } } }
);
employeeAliasSchema.index({ employeeId: 1 });
employeeAliasSchema.index({ normalizedAlias: 1 });

export default mongoose.model('EmployeeAlias', employeeAliasSchema);
