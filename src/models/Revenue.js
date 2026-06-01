import mongoose from 'mongoose';
import { toDateKey } from '../utils/dateRange.js';

const revenueSchema = new mongoose.Schema(
  {
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Chi nhánh là bắt buộc'],
    },
    date: {
      type: Date,
      required: [true, 'Ngày là bắt buộc'],
    },
    dateKey: {
      type: String,
      required: [true, 'Ngày (dateKey) là bắt buộc'],
    },
    amount: {
      type: Number,
      required: [true, 'Số tiền là bắt buộc'],
      min: [0, 'Số tiền không được âm'],
    },
    cashAmount: {
      type: Number,
      default: 0,
      min: [0, 'Tiền mặt không được âm'],
    },
    transferAmount: {
      type: Number,
      default: 0,
      min: [0, 'Chuyển khoản không được âm'],
    },
    otherAmount: {
      type: Number,
      default: 0,
      min: [0, 'Khoản khác không được âm'],
    },
    orderCount: {
      type: Number,
      default: 0,
      min: [0, 'Số đơn không được âm'],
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
    status: {
      type: String,
      enum: ['draft', 'submitted', 'confirmed'],
      default: 'submitted',
    },
  },
  {
    timestamps: true,
  }
);

revenueSchema.index({ branchId: 1, dateKey: 1 }, { unique: true });
revenueSchema.index({ branchId: 1, dateKey: 1 });
revenueSchema.index({ dateKey: 1 });
revenueSchema.index({ date: 1 });

revenueSchema.pre('save', function (next) {
  // Backfill / normalize business date
  if (!this.dateKey && this.date) {
    this.dateKey = toDateKey(this.date);
  }
  if (this.dateKey) {
    // Store at noon UTC to avoid timezone shifting across days/months
    this.date = new Date(`${this.dateKey}T12:00:00.000Z`);
  }
  next();
});

export default mongoose.model('Revenue', revenueSchema);
