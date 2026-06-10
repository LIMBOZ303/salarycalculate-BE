/**
 * Phase 6: EmployeeBranchAssignment + EmployeeAlias flow tests
 *
 * Prerequisites:
 *   - MongoDB running
 *   - Server on http://localhost:5000
 *   - Admin seeded (admin@gmail.com / 123456)
 *
 * Run: npm run test:phase6
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';
const TS = Date.now();

let failed = 0;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const pickId = (obj) => {
  if (!obj) return null;
  if (typeof obj === 'string') return obj;
  return obj._id || obj.id || null;
};

const sameId = (a, b) => String(a) === String(b);

const logPass = (msg) => console.log(`  PASS: ${msg}`);
const logFail = (msg, res) => {
  failed++;
  console.log(`  FAIL: ${msg}`);
  if (res) {
    console.log(`        status: ${res.status}`);
    console.log(`        body: ${JSON.stringify(res.body, null, 2)}`);
  }
};

const assert = (condition, msg, res) => {
  if (condition) { logPass(msg); return true; }
  logFail(msg, res);
  return false;
};

async function request(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const options = { method, headers };
  if (body && method !== 'GET') options.body = JSON.stringify(body);

  try {
    const res = await fetch(`${BASE_URL}${path}`, options);
    let json = null;
    try { json = await res.json(); } catch { json = null; }
    return { status: res.status, body: json, ok: true };
  } catch (error) {
    const hint = error.cause?.code === 'ECONNREFUSED'
      ? `Server not reachable at ${BASE_URL}. Run: npm run dev`
      : error.message;
    return { status: 0, body: { success: false, message: hint }, ok: false };
  }
}

async function runTest(name, fn) {
  console.log(`\n[${name}]`);
  try {
    await fn();
  } catch (err) {
    logFail(`${name} threw: ${err.message}`);
    console.error(err);
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  if (typeof fetch === 'undefined') {
    console.error('Node.js >= 18 required for fetch. Or: npm install node-fetch');
    process.exit(1);
  }

  console.log('=== Phase 6: EmployeeBranchAssignment + EmployeeAlias Tests ===');
  console.log(`BASE_URL : ${BASE_URL}`);
  console.log(`Timestamp: ${TS}`);

  let ADMIN_TOKEN = null;
  let BRANCH1_ID = null;
  let BRANCH2_ID = null;
  let EMPLOYEE_USER_ID = null;
  let EMPLOYEE_ID = null;
  let EMPLOYEE_EMAIL = null;
  let EMPLOYEE_TOKEN = null;
  let ASSIGNMENT1_ID = null;
  let ASSIGNMENT2_ID = null;
  let ALIAS_ID = null;

  // ── 1. Server health ─────────────────────────────────────────────────────────
  await runTest('1. Server health check', async () => {
    const res = await request('GET', '/');
    assert(res.status === 200, 'server reachable', res);
  });

  // ── 2. Admin login ────────────────────────────────────────────────────────────
  await runTest('2. Admin login', async () => {
    const res = await request('POST', '/api/auth/login', {
      email: 'admin@gmail.com',
      password: '123456',
    });
    assert(res.status === 200, 'status 200', res);
    assert(res.body?.data?.user?.role === 'admin', 'role admin', res);
    ADMIN_TOKEN = res.body?.data?.token;
    assert(!!ADMIN_TOKEN, 'token received', res);
  });

  if (!ADMIN_TOKEN) {
    console.error('\nCannot continue without ADMIN_TOKEN. Run: npm run seed');
    process.exit(1);
  }

  // ── 3. Get or create branch 1 ────────────────────────────────────────────────
  await runTest('3. Create branch 1', async () => {
    const res = await request('POST', '/api/branches', {
      name: `Phase6 Branch1 ${TS}`,
      address: 'Branch1 Address',
      phone: '0901111111',
      latitude: 10.762622,
      longitude: 106.660172,
      allowedRadiusMeters: 100,
    }, ADMIN_TOKEN);
    assert([200, 201].includes(res.status), 'create branch 1', res);
    const branch = res.body?.data?.branch || res.body?.data;
    BRANCH1_ID = pickId(branch);
    assert(!!BRANCH1_ID, 'BRANCH1_ID exists', res);
  });

  // ── 4. Create branch 2 ───────────────────────────────────────────────────────
  await runTest('4. Create branch 2', async () => {
    const res = await request('POST', '/api/branches', {
      name: `Phase6 Branch2 ${TS}`,
      address: 'Branch2 Address',
      phone: '0902222222',
      latitude: 10.776889,
      longitude: 106.700981,
      allowedRadiusMeters: 100,
    }, ADMIN_TOKEN);
    assert([200, 201].includes(res.status), 'create branch 2', res);
    const branch = res.body?.data?.branch || res.body?.data;
    BRANCH2_ID = pickId(branch);
    assert(!!BRANCH2_ID, 'BRANCH2_ID exists', res);
  });

  if (!BRANCH1_ID || !BRANCH2_ID) {
    console.error('\nCannot continue without both branch IDs');
    process.exit(1);
  }

  // ── 5. Register & approve employee ───────────────────────────────────────────
  EMPLOYEE_EMAIL = `phase6_emp_${TS}@gmail.com`;
  await runTest('5. Register employee', async () => {
    const res = await request('POST', '/api/auth/register', {
      fullName: `Phase6 Employee ${TS}`,
      phone: '0900000006',
      email: EMPLOYEE_EMAIL,
      password: '123456',
    });
    assert([200, 201].includes(res.status), 'register', res);
    const user = res.body?.data?.user || res.body?.data;
    EMPLOYEE_USER_ID = pickId(user);
    assert(!!EMPLOYEE_USER_ID, 'EMPLOYEE_USER_ID exists', res);
  });

  await runTest('6. Admin approve employee', async () => {
    const res = await request('POST', `/api/admin/employees/${EMPLOYEE_USER_ID}/approve`, {
      branchId: BRANCH1_ID,
      position: 'Nhân viên pha chế',
      hourlyRate: 30000,
    }, ADMIN_TOKEN);
    assert([200, 201].includes(res.status), 'approve', res);
    const employee = res.body?.data?.employee;
    EMPLOYEE_ID = pickId(employee);
    assert(!!EMPLOYEE_ID, 'EMPLOYEE_ID exists', res);
  });

  if (!EMPLOYEE_ID) {
    console.error('\nCannot continue without EMPLOYEE_ID');
    process.exit(1);
  }

  // ── 7. Employee login ────────────────────────────────────────────────────────
  await runTest('7. Employee login', async () => {
    const res = await request('POST', '/api/auth/login', {
      email: EMPLOYEE_EMAIL,
      password: '123456',
    });
    assert(res.status === 200, 'login 200', res);
    EMPLOYEE_TOKEN = res.body?.data?.token;
    assert(!!EMPLOYEE_TOKEN, 'employee token', res);
  });

  // ── 8. Create assignment employee + branch 1 ─────────────────────────────────
  await runTest('8. Create assignment employee -> branch1', async () => {
    const res = await request('POST', '/api/employee-branch-assignments', {
      employeeId: EMPLOYEE_ID,
      branchId: BRANCH1_ID,
      isPrimary: true,
      startDateKey: '2026-01-01',
      note: 'Chi nhánh chính',
    }, ADMIN_TOKEN);
    assert([200, 201].includes(res.status), 'create assignment', res);
    assert(res.body?.success === true, 'success true', res);
    const assignment = res.body?.data?.assignment;
    ASSIGNMENT1_ID = pickId(assignment);
    assert(!!ASSIGNMENT1_ID, 'ASSIGNMENT1_ID exists', res);
    assert(assignment?.isPrimary === true, 'isPrimary true', res);
  });

  // ── 9. Create assignment employee + branch 2 ─────────────────────────────────
  await runTest('9. Create assignment employee -> branch2 (set isPrimary)', async () => {
    const res = await request('POST', '/api/employee-branch-assignments', {
      employeeId: EMPLOYEE_ID,
      branchId: BRANCH2_ID,
      isPrimary: true,
      startDateKey: '2026-03-01',
      note: 'Chi nhánh phụ thành chính',
    }, ADMIN_TOKEN);
    assert([200, 201].includes(res.status), 'create assignment2', res);
    const assignment = res.body?.data?.assignment;
    ASSIGNMENT2_ID = pickId(assignment);
    assert(!!ASSIGNMENT2_ID, 'ASSIGNMENT2_ID exists', res);
    assert(assignment?.isPrimary === true, 'assignment2 isPrimary true', res);
  });

  // ── 10. Verify branch1 assignment isPrimary is now false ──────────────────────
  await runTest('10. Verify branch1 assignment isPrimary = false after branch2 set as primary', async () => {
    const res = await request('GET', `/api/employee-branch-assignments?employeeId=${EMPLOYEE_ID}`, null, ADMIN_TOKEN);
    assert(res.status === 200, 'GET assignments 200', res);
    const assignments = res.body?.data?.assignments || [];
    assert(Array.isArray(assignments), 'assignments is array', res);
    assert(assignments.length >= 2, 'at least 2 assignments', res);

    const a1 = assignments.find(a => sameId(pickId(a), ASSIGNMENT1_ID));
    const a2 = assignments.find(a => sameId(pickId(a), ASSIGNMENT2_ID));

    assert(!!a1, 'assignment1 found in list', res);
    assert(!!a2, 'assignment2 found in list', res);
    assert(a1?.isPrimary === false, 'assignment1 isPrimary = false', res);
    assert(a2?.isPrimary === true, 'assignment2 isPrimary = true', res);
  });

  // ── 11. GET list assignments ─────────────────────────────────────────────────
  await runTest('11. GET all assignments (admin)', async () => {
    const res = await request('GET', '/api/employee-branch-assignments', null, ADMIN_TOKEN);
    assert(res.status === 200, 'status 200', res);
    assert(res.body?.success === true, 'success true', res);
    const assignments = res.body?.data?.assignments || [];
    assert(Array.isArray(assignments), 'data is array', res);
  });

  // ── 12. Employee GET /me ──────────────────────────────────────────────────────
  await runTest('12. Employee GET /me assignments', async () => {
    const res = await request('GET', '/api/employee-branch-assignments/me', null, EMPLOYEE_TOKEN);
    assert(res.status === 200, 'status 200', res);
    assert(res.body?.success === true, 'success true', res);
    const assignments = res.body?.data?.assignments || [];
    assert(Array.isArray(assignments), 'assignments array', res);
    // Should have active assignments
    const allActive = assignments.every(a => a.status === 'active');
    assert(allActive, 'all returned assignments are active', res);
  });

  // ── 13. Create alias "Cường Test" ────────────────────────────────────────────
  await runTest('13. Create alias "Cường Test"', async () => {
    const res = await request('POST', '/api/employee-aliases', {
      employeeId: EMPLOYEE_ID,
      branchId: BRANCH1_ID,
      alias: 'Cường Test',
      source: 'manual',
      note: 'Test alias Phase 6',
    }, ADMIN_TOKEN);
    assert([200, 201].includes(res.status), 'create alias', res);
    assert(res.body?.success === true, 'success true', res);
    const alias = res.body?.data?.alias;
    ALIAS_ID = pickId(alias);
    assert(!!ALIAS_ID, 'ALIAS_ID exists', res);
    assert(alias?.normalizedAlias === 'cuong test', `normalizedAlias = "cuong test" (got: "${alias?.normalizedAlias}")`, res);
  });

  // ── 14. Match alias "cuong test" ────────────────────────────────────────────
  await runTest('14. Match alias "cuong test"', async () => {
    const res = await request('GET', `/api/employee-aliases/match?alias=cuong%20test&branchId=${BRANCH1_ID}`, null, ADMIN_TOKEN);
    assert(res.status === 200, 'status 200', res);
    assert(res.body?.success === true, 'success true', res);
    const matched = res.body?.data?.matched;
    assert(!!matched, 'matched result exists', res);
    assert(sameId(pickId(matched?.employee), EMPLOYEE_ID), 'matched employee is correct', res);
  });

  // ── 15. Match alias with Vietnamese input ────────────────────────────────────
  await runTest('15. Match alias "Cường Test" (with diacritics)', async () => {
    const encoded = encodeURIComponent('Cường Test');
    const res = await request('GET', `/api/employee-aliases/match?alias=${encoded}&branchId=${BRANCH1_ID}`, null, ADMIN_TOKEN);
    assert(res.status === 200, 'status 200', res);
    const matched = res.body?.data?.matched;
    assert(!!matched, 'matched with diacritics', res);
  });

  // ── 16. Update alias ─────────────────────────────────────────────────────────
  await runTest('16. Update alias', async () => {
    const res = await request('PATCH', `/api/employee-aliases/${ALIAS_ID}`, {
      alias: 'Cường GV Updated',
      note: 'Updated note',
    }, ADMIN_TOKEN);
    assert(res.status === 200, 'status 200', res);
    assert(res.body?.success === true, 'success true', res);
    const alias = res.body?.data?.alias;
    assert(alias?.normalizedAlias === 'cuong gv updated', `normalizedAlias updated (got: "${alias?.normalizedAlias}")`, res);
  });

  // ── 17. Get all aliases ───────────────────────────────────────────────────────
  await runTest('17. GET all aliases (admin)', async () => {
    const res = await request('GET', `/api/employee-aliases?employeeId=${EMPLOYEE_ID}`, null, ADMIN_TOKEN);
    assert(res.status === 200, 'status 200', res);
    const aliases = res.body?.data?.aliases || [];
    assert(aliases.length >= 1, 'at least 1 alias returned', res);
  });

  // ── 18. Delete alias ─────────────────────────────────────────────────────────
  await runTest('18. Delete alias (hard delete)', async () => {
    const res = await request('DELETE', `/api/employee-aliases/${ALIAS_ID}`, null, ADMIN_TOKEN);
    assert(res.status === 200, 'status 200', res);
    assert(res.body?.success === true, 'success true', res);
  });

  // ── 19. Verify alias deleted ─────────────────────────────────────────────────
  await runTest('19. Verify alias is gone after delete', async () => {
    const res = await request('GET', `/api/employee-aliases?employeeId=${EMPLOYEE_ID}`, null, ADMIN_TOKEN);
    const aliases = res.body?.data?.aliases || [];
    const stillExists = aliases.some(a => sameId(pickId(a), ALIAS_ID));
    assert(!stillExists, 'alias not found after delete', res);
  });

  // ── 20. Inactive assignment 1 via DELETE ─────────────────────────────────────
  await runTest('20. Inactive assignment1 (soft delete)', async () => {
    const res = await request('DELETE', `/api/employee-branch-assignments/${ASSIGNMENT1_ID}`, null, ADMIN_TOKEN);
    assert(res.status === 200, 'status 200', res);
    assert(res.body?.success === true, 'success true', res);
    const assignment = res.body?.data?.assignment;
    assert(assignment?.status === 'inactive', 'status inactive', res);
    assert(!!assignment?.endDateKey, 'endDateKey set', res);
  });

  // ── 21. Verify assignment1 is inactive ───────────────────────────────────────
  await runTest('21. Verify assignment1 status = inactive', async () => {
    const res = await request('GET', `/api/employee-branch-assignments?employeeId=${EMPLOYEE_ID}&status=active`, null, ADMIN_TOKEN);
    const assignments = res.body?.data?.assignments || [];
    const a1 = assignments.find(a => sameId(pickId(a), ASSIGNMENT1_ID));
    assert(!a1, 'assignment1 not in active list', res);
  });

  // ── 22. Employee /me only returns active assignments ─────────────────────────
  await runTest('22. Employee /me shows only active assignments (branch2 active, branch1 inactive)', async () => {
    const res = await request('GET', '/api/employee-branch-assignments/me', null, EMPLOYEE_TOKEN);
    const assignments = res.body?.data?.assignments || [];
    const hasBranch2 = assignments.some(a => sameId(pickId(a.branchId), BRANCH2_ID));
    const hasBranch1 = assignments.some(a => sameId(pickId(a.branchId), BRANCH1_ID));
    assert(hasBranch2, 'branch2 assignment visible', res);
    assert(!hasBranch1, 'branch1 assignment not visible (inactive)', res);
  });

  // ── 23. No hourlyRate in assignment ──────────────────────────────────────────
  await runTest('23. Assignments do NOT contain hourlyRate', async () => {
    const res = await request('GET', `/api/employee-branch-assignments?employeeId=${EMPLOYEE_ID}`, null, ADMIN_TOKEN);
    const assignments = res.body?.data?.assignments || [];
    const hasHourlyRate = assignments.some(a => a.hourlyRate !== undefined);
    assert(!hasHourlyRate, 'no hourlyRate field in assignments', res);
  });

  // ── 24. Employee detail has assignments array ─────────────────────────────────
  await runTest('24. GET /api/employees/:id includes assignments array', async () => {
    const res = await request('GET', `/api/employees/${EMPLOYEE_ID}`, null, ADMIN_TOKEN);
    assert(res.status === 200, 'status 200', res);
    const employee = res.body?.data?.employee;
    assert(Array.isArray(employee?.assignments), 'employee.assignments is array', res);
    assert(Array.isArray(employee?.aliases), 'employee.aliases is array', res);
    // Confirm hourlyRate still intact
    assert(employee?.hourlyRate != null, 'employee.hourlyRate preserved', res);
    assert(employee?.branchId != null, 'employee.branchId preserved', res);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\n=== Summary Phase 6 ===');
  if (failed > 0) {
    console.log(`${failed} assertion(s) FAILED.`);
    process.exit(1);
  }
  console.log('All Phase 6 tests PASSED ✓');
  process.exit(0);
}

main().catch((err) => {
  console.error('Test runner crashed:', err.message);
  if (err.cause?.code === 'ECONNREFUSED') {
    console.error('Cannot connect to server. Start with: npm run dev');
  }
  process.exit(1);
});
