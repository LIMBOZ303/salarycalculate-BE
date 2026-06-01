/**
 * Phase 5: Payroll flow tests
 * Prerequisites: server running, MongoDB, admin seeded
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../src/config/db.js';
import Attendance from '../src/models/Attendance.js';
import Employee from '../src/models/Employee.js';

dotenv.config();

const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';
const TS = Date.now();

const HOURLY_RATE = 27000;
const TEST_MONTH = 6;
const TEST_YEAR = 2026;

let failed = 0;

const createRandomEmail = (prefix) => `${prefix}_${TS}@gmail.com`;

const pickId = (obj) => {
  if (!obj) return null;
  if (typeof obj === 'string') return obj;
  return obj._id || obj.id || null;
};

const logPass = (msg) => console.log(`  PASS: ${msg}`);
const logFail = (msg, res) => {
  failed += 1;
  console.log(`  FAIL: ${msg}`);
  if (res) {
    console.log(`        status: ${res.status}`);
    console.log(`        body: ${JSON.stringify(res.body, null, 2)}`);
  }
};

const assert = (cond, msg, res) => (cond ? logPass(msg) : logFail(msg, res));

async function request(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const options = { method, headers };
  if (body && method !== 'GET') options.body = JSON.stringify(body);

  try {
    const res = await fetch(`${BASE_URL}${path}`, options);
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, body: json, ok: true };
  } catch (error) {
    const hint =
      error.cause?.code === 'ECONNREFUSED'
        ? `Server not reachable at ${BASE_URL}. Run: npm run dev`
        : error.message;
    return { status: 0, body: { success: false, message: hint }, ok: false };
  }
}

async function getTokenFromLogin(email, password) {
  const res = await request('POST', '/api/auth/login', { email, password });
  return res.body?.data?.token || null;
}

async function runTest(name, fn) {
  console.log(`\n[${name}]`);
  try {
    await fn();
  } catch (e) {
    logFail(`${name}: ${e.message}`);
    console.error(e);
  }
}

async function createAndActivateUser(adminToken, { email, role, branchId = null }) {
  await request('POST', '/api/auth/register', {
    fullName: `User ${email}`,
    phone: `09${String(TS + Math.floor(Math.random() * 10000)).slice(-8)}`,
    email,
    password: '123456',
  });

  const pending = await request('GET', '/api/admin/employees/pending', null, adminToken);
  const users = pending.body?.data?.users || [];
  const user = users.find((u) => u.email === email);
  const userId = pickId(user);

  const rolePayload = branchId ? { role, branchId } : { role };
  await request('PATCH', `/api/admin/users/${userId}/role`, rolePayload, adminToken);
  await request(
    'PATCH',
    `/api/admin/users/${userId}/status`,
    { status: 'active', reason: 'Phase 5 test' },
    adminToken
  );

  const token = await getTokenFromLogin(email, '123456');
  return { userId, token };
}

async function setupPayrollEmployee(adminToken) {
  const email = createRandomEmail('payroll_emp');

  const branchRes = await request(
    'POST',
    '/api/branches',
    {
      name: `Payroll Branch ${TS}`,
      address: 'Payroll Test Address',
      phone: '0900000099',
      latitude: 10.762622,
      longitude: 106.660172,
      allowedRadiusMeters: 100,
    },
    adminToken
  );
  const branchId = pickId(branchRes.body?.data?.branch || branchRes.body?.data);

  await request('POST', '/api/auth/register', {
    fullName: `Payroll Employee ${TS}`,
    phone: `09${String(TS + 1).slice(-8)}`,
    email,
    password: '123456',
  });

  const usersRes = await request('GET', '/api/admin/employees/pending', null, adminToken);
  const users = usersRes.body?.data?.users || [];
  const user = users.find((u) => u.email === email);
  const userId = pickId(user);

  await request(
    'POST',
    `/api/admin/employees/${userId}/approve`,
    {
      branchId,
      position: 'Nhân viên payroll test',
      hourlyRate: HOURLY_RATE,
      startDate: '2026-01-01',
      note: 'Phase 5 test',
    },
    adminToken
  );

  const loginRes = await request('POST', '/api/auth/login', { email, password: '123456' });
  const token = loginRes.body?.data?.token;

  const employee = await Employee.findOne({ userId });
  return { email, userId, branchId, token, employeeId: pickId(employee) };
}

async function seedAttendances(employeeId, userId, branchId) {
  const rows = [
    {
      date: new Date('2026-05-31T17:00:00.000Z'),
      totalHours: 8,
      lateMinutes: 15,
      status: 'completed',
    },
    {
      date: new Date('2026-06-07T17:00:00.000Z'),
      totalHours: 8,
      lateMinutes: 0,
      status: 'completed',
    },
  ];

  for (const row of rows) {
    await Attendance.findOneAndUpdate(
      { employeeId, date: row.date },
      {
        employeeId,
        userId,
        branchId,
        date: row.date,
        checkInTime: row.date,
        checkOutTime: new Date(row.date.getTime() + 8 * 3600000),
        totalHours: row.totalHours,
        lateMinutes: row.lateMinutes,
        status: row.status,
        isLocked: false,
      },
      { upsert: true, new: true }
    );
  }
}

async function main() {
  if (typeof fetch === 'undefined') {
    console.error('Cần Node.js 18+ (fetch built-in)');
    process.exit(1);
  }

  console.log('=== Phase 5 Payroll Flow Tests ===');
  console.log(`BASE_URL: ${BASE_URL}`);
  console.log(`Timestamp: ${TS}`);

  let ADMIN_TOKEN = null;
  let BRANCH_ID = null;
  let OTHER_BRANCH_ID = null;
  let EMPLOYEE_ID = null;
  let EMPLOYEE_USER_ID = null;
  let EMPLOYEE_TOKEN = null;
  let PAYROLL_ID = null;
  let OWNER_TOKEN = null;
  let MANAGER_TOKEN = null;
  let OTHER_MANAGER_TOKEN = null;

  await connectDB();

  await runTest('1. GET / health', async () => {
    const res = await request('GET', '/');
    assert(res.ok !== false, 'server reachable', res);
    assert(res.status === 200 && res.body?.success === true, 'health ok', res);
  });

  await runTest('2. Admin login', async () => {
    const res = await request('POST', '/api/auth/login', {
      email: 'admin@gmail.com',
      password: '123456',
    });
    assert(res.status === 200 && res.body?.data?.token, 'admin login', res);
    ADMIN_TOKEN = res.body?.data?.token || null;
  });

  if (!ADMIN_TOKEN) {
    console.error('Run: npm run seed');
    await mongoose.disconnect();
    process.exit(1);
  }

  await runTest('3. Create branch + employee', async () => {
    const setup = await setupPayrollEmployee(ADMIN_TOKEN);
    BRANCH_ID = setup.branchId;
    EMPLOYEE_ID = setup.employeeId;
    EMPLOYEE_USER_ID = setup.userId;
    EMPLOYEE_TOKEN = setup.token;
    assert(!!BRANCH_ID && !!EMPLOYEE_ID && !!EMPLOYEE_TOKEN, 'employee setup', {
      status: 200,
      body: {},
    });
  });

  await runTest('4. Seed attendances for June 2026', async () => {
    await seedAttendances(EMPLOYEE_ID, EMPLOYEE_USER_ID, BRANCH_ID);
    const count = await Attendance.countDocuments({ employeeId: EMPLOYEE_ID });
    assert(count >= 2, `attendance records: ${count}`, { status: 200, body: {} });
  });

  await runTest('5. Create payroll adjustments', async () => {
    const items = [
      { type: 'penalty', amount: 50000, reason: 'Đi trễ nhiều lần' },
      { type: 'fixed_deduction', amount: 30000, reason: 'Khấu trừ cố định' },
      { type: 'bonus', amount: 100000, reason: 'Thưởng hiệu suất' },
    ];

    for (const item of items) {
      const res = await request(
        'POST',
        '/api/payroll-adjustments',
        {
          employeeId: EMPLOYEE_ID,
          month: TEST_MONTH,
          year: TEST_YEAR,
          ...item,
          note: '',
        },
        ADMIN_TOKEN
      );
      assert(res.status === 201 && res.body?.success, `adjustment ${item.type}`, res);
    }
  });

  await runTest('6. Calculate payroll', async () => {
    const res = await request(
      'POST',
      '/api/payrolls/calculate',
      {
        month: TEST_MONTH,
        year: TEST_YEAR,
        employeeId: EMPLOYEE_ID,
        recalculate: true,
      },
      ADMIN_TOKEN
    );
    assert(res.status === 200 && res.body?.success, 'calculate ok', res);

    const payrolls = res.body?.data?.payrolls || [];
    const payroll = payrolls.find((p) => String(p.employeeId) === String(EMPLOYEE_ID));
    PAYROLL_ID = pickId(payroll);

    const expectedBase = 16 * HOURLY_RATE;
    const expectedHeld = 8 * HOURLY_RATE;
    const expectedPayable =
      expectedBase - expectedHeld - 50000 - 30000 + 100000;

    assert(payroll?.totalHours === 16, `totalHours=16 (got ${payroll?.totalHours})`, res);
    assert(payroll?.baseSalary === expectedBase, `baseSalary=${expectedBase}`, res);
    assert(
      payroll?.heldCurrentAmount === expectedHeld,
      `heldCurrentAmount=${expectedHeld}`,
      res
    );
    assert(payroll?.totalPenalty === 50000, 'totalPenalty=50000', res);
    assert(payroll?.totalFixedDeduction === 30000, 'totalFixedDeduction=30000', res);
    assert(payroll?.totalBonus === 100000, 'totalBonus=100000', res);
    assert(
      payroll?.payableAmount === expectedPayable,
      `payableAmount=${expectedPayable} (got ${payroll?.payableAmount})`,
      res
    );
  });

  await runTest('7. GET payroll list', async () => {
    const res = await request(
      'GET',
      `/api/payrolls?month=${TEST_MONTH}&year=${TEST_YEAR}&employeeId=${EMPLOYEE_ID}`,
      null,
      ADMIN_TOKEN
    );
    assert(res.status === 200 && (res.body?.data?.payrolls?.length || 0) >= 1, 'list payrolls', res);
  });

  await runTest('8. GET monthly summary', async () => {
    const res = await request(
      'GET',
      `/api/payrolls/summary/monthly?month=${TEST_MONTH}&year=${TEST_YEAR}&branchId=${BRANCH_ID}`,
      null,
      ADMIN_TOKEN
    );
    assert(res.status === 200 && res.body?.data?.totalEmployees >= 1, 'monthly summary', res);
  });

  await runTest('9. Confirm payroll', async () => {
    const res = await request(
      'POST',
      `/api/payrolls/${PAYROLL_ID}/confirm`,
      {},
      ADMIN_TOKEN
    );
    assert(res.status === 200 && res.body?.data?.payroll?.status === 'confirmed', 'confirmed', res);
  });

  await runTest('10. Pay payroll', async () => {
    const res = await request(
      'POST',
      `/api/payrolls/${PAYROLL_ID}/pay`,
      { note: 'Paid phase 5 test' },
      ADMIN_TOKEN
    );
    assert(res.status === 200 && res.body?.data?.payroll?.status === 'paid', 'paid', res);
  });

  await runTest('11. Owner can view, cannot calculate', async () => {
    const ownerEmail = createRandomEmail('payroll_owner');
    const owner = await createAndActivateUser(ADMIN_TOKEN, { email: ownerEmail, role: 'owner' });
    OWNER_TOKEN = owner.token;

    const getRes = await request('GET', `/api/payrolls/${PAYROLL_ID}`, null, OWNER_TOKEN);
    assert(getRes.status === 200, 'owner GET payroll', getRes);

    const calcRes = await request(
      'POST',
      '/api/payrolls/calculate',
      { month: TEST_MONTH, year: TEST_YEAR, recalculate: true },
      OWNER_TOKEN
    );
    assert(calcRes.status === 403, 'owner POST calculate forbidden', calcRes);
  });

  await runTest('12. Branch manager scope', async () => {
    const otherBranch = await request(
      'POST',
      '/api/branches',
      {
        name: `Other Payroll Branch ${TS}`,
        address: 'Other',
        phone: '0900000088',
        latitude: 10.77,
        longitude: 106.67,
        allowedRadiusMeters: 100,
      },
      ADMIN_TOKEN
    );
    OTHER_BRANCH_ID = pickId(otherBranch.body?.data?.branch || otherBranch.body?.data);

    const mgrEmail = createRandomEmail('payroll_mgr');
    const mgr = await createAndActivateUser(ADMIN_TOKEN, {
      email: mgrEmail,
      role: 'branch_manager',
      branchId: BRANCH_ID,
    });
    MANAGER_TOKEN = mgr.token;

    const otherMgrEmail = createRandomEmail('payroll_mgr_other');
    const otherMgr = await createAndActivateUser(ADMIN_TOKEN, {
      email: otherMgrEmail,
      role: 'branch_manager',
      branchId: OTHER_BRANCH_ID,
    });
    OTHER_MANAGER_TOKEN = otherMgr.token;

    const ownList = await request(
      'GET',
      `/api/payrolls?month=${TEST_MONTH}&year=${TEST_YEAR}`,
      null,
      MANAGER_TOKEN
    );
    const ownPayrolls = ownList.body?.data?.payrolls || [];
    const allOwnBranch = ownPayrolls.every((p) => String(p.branchId) === String(BRANCH_ID));
    assert(ownList.status === 200 && allOwnBranch, 'manager sees own branch only', ownList);

    const otherList = await request(
      'GET',
      `/api/payrolls?month=${TEST_MONTH}&year=${TEST_YEAR}&employeeId=${EMPLOYEE_ID}`,
      null,
      OTHER_MANAGER_TOKEN
    );
    const otherPayrolls = otherList.body?.data?.payrolls || [];
    assert(
      otherList.status === 200 && otherPayrolls.length === 0,
      'other branch manager cannot see payroll',
      otherList
    );
  });

  await runTest('13. Employee me + list forbidden', async () => {
    const meRes = await request(
      'GET',
      `/api/payrolls/me?month=${TEST_MONTH}&year=${TEST_YEAR}`,
      null,
      EMPLOYEE_TOKEN
    );
    assert(meRes.status === 200 && meRes.body?.data?.payroll, 'employee GET me', meRes);

    const listRes = await request(
      'GET',
      `/api/payrolls?month=${TEST_MONTH}&year=${TEST_YEAR}`,
      null,
      EMPLOYEE_TOKEN
    );
    assert(listRes.status === 403, 'employee GET list forbidden', listRes);
  });

  await mongoose.disconnect();

  console.log('\n========================================');
  if (failed > 0) {
    console.log(`FAILED: ${failed} test(s)`);
    process.exit(1);
  }
  console.log('All Phase 5 Payroll tests passed');
  process.exit(0);
}

main();
