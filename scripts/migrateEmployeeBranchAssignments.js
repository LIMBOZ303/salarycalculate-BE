/**
 * Migration script: Tạo EmployeeBranchAssignment từ Employee.branchId hiện có
 *
 * Run: npm run migrate:employee-branch-assignments
 * Hoặc: node scripts/migrateEmployeeBranchAssignments.js
 *
 * Yêu cầu: Server không cần chạy, chỉ cần kết nối DB
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env từ thư mục gốc project
const envPath = join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else {
  dotenv.config();
}

// Import models sau khi dotenv load
const { default: Employee } = await import('../src/models/Employee.js');
const { default: EmployeeBranchAssignment } = await import('../src/models/EmployeeBranchAssignment.js');

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/managerpj';

async function migrate() {
  console.log('=== Migration: EmployeeBranchAssignment ===');
  console.log(`Connecting to: ${MONGO_URI.replace(/:\/\/[^@]+@/, '://***@')}`);

  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB\n');
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  const employees = await Employee.find({}).lean();

  const total = employees.length;
  let created = 0;
  let skipped = 0;
  let errors = 0;

  console.log(`Tổng số Employee: ${total}\n`);

  for (const emp of employees) {
    const label = `[${emp.employeeCode || emp._id}] ${emp.fullName || ''}`;

    if (!emp.branchId) {
      console.log(`  SKIP ${label} - Không có branchId`);
      skipped++;
      continue;
    }

    if (!emp.userId) {
      console.log(`  SKIP ${label} - Không có userId`);
      skipped++;
      continue;
    }

    try {
      // Kiểm tra đã tồn tại chưa
      const existing = await EmployeeBranchAssignment.findOne({
        employeeId: emp._id,
        branchId: emp.branchId,
      });

      if (existing) {
        console.log(`  SKIP ${label} - Assignment đã tồn tại (branchId: ${emp.branchId})`);
        skipped++;
        continue;
      }

      // Tính startDateKey từ employee.createdAt hoặc hôm nay
      let startDateKey;
      if (emp.createdAt) {
        const d = new Date(emp.createdAt);
        startDateKey = d.toISOString().slice(0, 10);
      } else {
        startDateKey = new Date().toISOString().slice(0, 10);
      }

      await EmployeeBranchAssignment.create({
        employeeId: emp._id,
        userId: emp.userId,
        branchId: emp.branchId,
        isPrimary: true,
        status: emp.status === 'active' ? 'active' : 'inactive',
        startDateKey,
        endDateKey: null,
        note: 'Migrated from Employee.branchId',
        createdBy: null,
        updatedBy: null,
      });

      console.log(`  CREATE ${label} -> branchId: ${emp.branchId}, startDateKey: ${startDateKey}`);
      created++;
    } catch (err) {
      console.error(`  ERROR ${label} - ${err.message}`);
      errors++;
    }
  }

  console.log('\n=== Migration Summary ===');
  console.log(`Tổng Employee    : ${total}`);
  console.log(`Tạo mới          : ${created}`);
  console.log(`Đã tồn tại/Skip  : ${skipped}`);
  console.log(`Lỗi              : ${errors}`);
  console.log('========================\n');

  await mongoose.disconnect();
  console.log('Disconnected from MongoDB');

  if (errors > 0) {
    process.exit(1);
  }
  process.exit(0);
}

migrate().catch((err) => {
  console.error('Migration crashed:', err.message);
  console.error(err);
  process.exit(1);
});
