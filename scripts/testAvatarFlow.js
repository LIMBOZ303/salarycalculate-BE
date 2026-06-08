/**
 * Avatar flow tests
 * Prerequisites: MongoDB running, server on http://localhost:5000, admin seeded
 *
 * Run: npm run test:avatar
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';

const MINIMAL_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

let failed = 0;

const logPass = (message) => {
  console.log(`  PASS: ${message}`);
};

const logFail = (message, response) => {
  failed += 1;
  console.log(`  FAIL: ${message}`);
  if (response) {
    console.log(`        status: ${response.status}`);
    console.log(`        body: ${JSON.stringify(response.body, null, 2)}`);
  }
};

const assert = (condition, message, response) => {
  if (condition) {
    logPass(message);
    return true;
  }
  logFail(message, response);
  return false;
};

async function request(method, path, body = null, token = null) {
  const headers = {};
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  const options = { method, headers };
  if (body && method !== 'GET') {
    options.body = body instanceof FormData ? body : JSON.stringify(body);
  }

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
    return {
      status: 0,
      body: { success: false, message: hint, error: error.message },
      ok: false,
    };
  }
}

async function runTest(name, fn) {
  console.log(`\n[${name}]`);
  try {
    await fn();
  } catch (error) {
    logFail(`${name} threw error: ${error.message}`);
    console.error(error);
  }
}

async function main() {
  if (typeof fetch === 'undefined') {
    console.error('Node.js cần fetch (Node 18+).');
    process.exit(1);
  }

  console.log('=== Avatar Flow Tests ===');
  console.log(`BASE_URL: ${BASE_URL}`);

  let token = null;

  await runTest('1. Admin login', async () => {
    const res = await request('POST', '/api/auth/login', {
      email: 'admin@gmail.com',
      password: '123456',
    });
    assert(res.status === 200, 'status should be 200', res);
    assert(res.body?.success === true, 'success should be true', res);
    token = res.body?.data?.token || null;
    assert(!!token, 'token should exist', res);
  });

  await runTest('2. GET /api/auth/me has avatarUrl', async () => {
    const res = await request('GET', '/api/auth/me', null, token);
    assert(res.status === 200, 'status should be 200', res);
    assert(res.body?.success === true, 'success should be true', res);
    assert(
      Object.prototype.hasOwnProperty.call(res.body?.data?.user || {}, 'avatarUrl'),
      'user should have avatarUrl field',
      res
    );
  });

  await runTest('3. PATCH /api/users/me/avatar upload', async () => {
    const pngBuffer = Buffer.from(MINIMAL_PNG_BASE64, 'base64');
    const formData = new FormData();
    const blob = new Blob([pngBuffer], { type: 'image/png' });
    formData.append('avatar', blob, 'test-avatar.png');

    const res = await request('PATCH', '/api/users/me/avatar', formData, token);
    assert(res.status === 200, 'status should be 200', res);
    assert(res.body?.success === true, 'success should be true', res);
    assert(
      typeof res.body?.data?.avatarUrl === 'string' && res.body.data.avatarUrl.length > 0,
      'avatarUrl should be a non-empty string',
      res
    );
    assert(
      res.body?.data?.user?.avatarUrl === res.body?.data?.avatarUrl,
      'user.avatarUrl should match data.avatarUrl',
      res
    );
  });

  await runTest('4. GET /api/auth/me returns uploaded avatarUrl', async () => {
    const res = await request('GET', '/api/auth/me', null, token);
    assert(res.status === 200, 'status should be 200', res);
    assert(
      typeof res.body?.data?.user?.avatarUrl === 'string' &&
        res.body.data.user.avatarUrl.length > 0,
      'avatarUrl should be set after upload',
      res
    );
  });

  await runTest('5. DELETE /api/users/me/avatar', async () => {
    const res = await request('DELETE', '/api/users/me/avatar', null, token);
    assert(res.status === 200, 'status should be 200', res);
    assert(res.body?.success === true, 'success should be true', res);
    assert(res.body?.data?.avatarUrl === '', 'avatarUrl should be empty after delete', res);
    assert(res.body?.data?.user?.avatarUrl === '', 'user.avatarUrl should be empty', res);
  });

  await runTest('6. PATCH without file returns error', async () => {
    const formData = new FormData();
    const res = await request('PATCH', '/api/users/me/avatar', formData, token);
    assert(res.status === 400, 'status should be 400', res);
    assert(res.body?.success === false, 'success should be false', res);
  });

  console.log('\n=== Summary ===');
  if (failed > 0) {
    console.log(`FAILED: ${failed} test(s)`);
    process.exit(1);
  }
  console.log('All avatar tests passed.');
  process.exit(0);
}

main();
