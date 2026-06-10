import mongoose from 'mongoose';

const employeeBranchAssignmentSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: [true, 'Nhân viên là bắt buộc'],
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User là bắt buộc'],
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Chi nhánh là bắt buộc'],
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    startDateKey: {
      type: String, // format YYYY-MM-DD
      default: null,
    },
    endDateKey: {
      type: String, // format YYYY-MM-DD
      default: null,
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
employeeBranchAssignmentSchema.index({ employeeId: 1, branchId: 1 }, { unique: true });
employeeBranchAssignmentSchema.index({ branchId: 1, status: 1 });
employeeBranchAssignmentSchema.index({ employeeId: 1, status: 1 });
employeeBranchAssignmentSchema.index({ userId: 1, status: 1 });

// Pre-save hook to ensure only one primary assignment per employee
employeeBranchAssignmentSchema.pre('save', async function (next) {
  if (this.isModified('isPrimary') && this.isPrimary) {
    // Set all other assignments for this employee to non-primary
    await this.constructor.updateMany(
      { employeeId: this.employeeId, _id: { $ne: this._id } },
      { $set: { isPrimary: false } }
    );
  }
  next();
});

export default mongoose.model('EmployeeBranchAssignment', employeeBranchAssignmentSchema);
