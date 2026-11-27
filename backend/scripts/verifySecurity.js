const BASE = process.env.CAMPUSONE_API_URL || 'http://127.0.0.1:5000/api';

async function apiReq(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  let body;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, headers: res.headers, body };
}

async function login(email, password = 'CampusOne@123') {
  const res = await apiReq('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (res.status !== 200) {
    throw new Error(`Login failed for ${email}: HTTP ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.data;
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`  PASS  ${message}`);
}

async function run() {
  console.log('\nCampusOne Stage 6 Security & Penetration Verification Suite\n');

  // 1. Security headers check (Helmet + no X-Powered-By + rate limit headers)
  const health = await apiReq('/health');
  assert(health.status === 200, 'Health endpoint reachable (200)');
  assert(
    health.headers.get('x-content-type-options') === 'nosniff',
    'Helmet X-Content-Type-Options: nosniff header enforced',
  );
  assert(!health.headers.get('x-powered-by'), 'X-Powered-By fingerprint header disabled');
  assert(
    Boolean(health.headers.get('ratelimit-limit') || health.headers.get('x-ratelimit-limit')),
    'API rate-limit headers exposed on responses',
  );

  // 2. Default-deny on protected endpoints without token
  const protectedEndpoints = [
    '/students',
    '/users',
    '/analytics/overview',
    '/disciplinary',
    '/admin/audit-logs',
    '/admin/system-health',
    '/devices',
    '/marks',
    '/assessments',
  ];
  for (const ep of protectedEndpoints) {
    const res = await apiReq(ep);
    if (res.status !== 401) {
      throw new Error(`Endpoint ${ep} returned ${res.status} without auth (expected 401)`);
    }
  }
  console.log(`  PASS  Default-deny enforced across all ${protectedEndpoints.length} protected endpoints (401)`);

  // 3. Forged / alg:none JWT rejection
  const algNoneHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const fakePayload = Buffer.from(JSON.stringify({ sub: 'fake-admin', role: 'admin' })).toString('base64url');
  const forgedToken = `${algNoneHeader}.${fakePayload}.`;
  const forgedRes = await apiReq('/admin/audit-logs', {
    headers: { Authorization: `Bearer ${forgedToken}` },
  });
  assert(forgedRes.status === 401, 'Forged alg:none JWT rejected with 401');

  // Sign in test personas
  const admin = await login('admin@campusone.edu');
  const registrar = await login('registrar@campusone.edu');
  const hodCse = await login('hod.cse@campusone.edu');
  const faculty = await login('faculty@campusone.edu');
  const ananya = await login('student@campusone.edu');
  const rohan = await login('rohan.verma@campusone.edu');

  // 4. Vertical privilege escalation checks
  const studentAdminAudit = await apiReq('/admin/audit-logs', {
    headers: { Authorization: `Bearer ${ananya.accessToken}` },
  });
  assert(studentAdminAudit.status === 403, 'Student denied access to /admin/audit-logs (403)');

  const facultyAnalytics = await apiReq('/analytics/overview', {
    headers: { Authorization: `Bearer ${faculty.accessToken}` },
  });
  assert(facultyAnalytics.status === 403, 'Faculty denied access to /analytics/overview (403)');

  const authorityAdminLogs = await apiReq('/admin/audit-logs', {
    headers: { Authorization: `Bearer ${hodCse.accessToken}` },
  });
  assert(authorityAdminLogs.status === 403, 'Authority denied access to Admin /admin/audit-logs (403)');

  const authorityOverride = await apiReq('/admin/overrides', {
    method: 'POST',
    headers: { Authorization: `Bearer ${hodCse.accessToken}` },
    body: JSON.stringify({ target_type: 'fine', target_id: 'fake1234', new_value: 'waived', reason: 'Attempt escalation' }),
  });
  assert(authorityOverride.status === 403, 'Authority denied access to Admin /admin/overrides (403)');

  // 5. Horizontal privilege escalation & Department Scope isolation
  const allStudents = (
    await apiReq('/students', { headers: { Authorization: `Bearer ${admin.accessToken}` } })
  ).body.data.students;
  const rohanRec = allStudents.find((s) => s.roll_no === 'CO-2026-CSE-002');
  const kabirEce = allStudents.find((s) => s.department === 'ECE');
  assert(Boolean(rohanRec && kabirEce), 'Located CSE and ECE students for scope isolation tests');

  const horizontalRead = await apiReq(`/students/${rohanRec.id}`, {
    headers: { Authorization: `Bearer ${ananya.accessToken}` },
  });
  assert(horizontalRead.status === 403, 'Horizontal escalation blocked: Student A cannot view Student B profile (403)');

  const crossDeptBlock = await apiReq('/disciplinary', {
    method: 'POST',
    headers: { Authorization: `Bearer ${hodCse.accessToken}` },
    body: JSON.stringify({
      student_id: kabirEce.id,
      action_type: 'restrict',
      reason: 'Cross-department boundary test should fail',
    }),
  });
  assert(crossDeptBlock.status === 403, 'Department isolation enforced: CSE HOD cannot discipline ECE student (403)');

  const hodAnalytics = await apiReq('/analytics/overview', {
    headers: { Authorization: `Bearer ${hodCse.accessToken}` },
  });
  const regAnalytics = await apiReq('/analytics/overview', {
    headers: { Authorization: `Bearer ${registrar.accessToken}` },
  });
  assert(
    hodAnalytics.status === 200 && hodAnalytics.body.data.overview.scope === 'CSE',
    'CSE HOD analytics strictly scoped to CSE department',
  );
  assert(
    regAnalytics.status === 200 && regAnalytics.body.data.overview.scope === 'ALL',
    'Registrar analytics spans ALL departments',
  );

  // 6. Immediate token revocation on disciplinary Block & clean Unblock recovery
  const blockRes = await apiReq('/disciplinary', {
    method: 'POST',
    headers: { Authorization: `Bearer ${hodCse.accessToken}` },
    body: JSON.stringify({
      student_id: rohanRec.id,
      action_type: 'block',
      reason: 'Stage 6 security verification temporary block',
    }),
  });
  assert(blockRes.status === 201, 'CSE HOD successfully blocked CSE student');

  const blockedTokenUse = await apiReq('/auth/me', {
    headers: { Authorization: `Bearer ${rohan.accessToken}` },
  });
  assert(blockedTokenUse.status === 403, 'Blocked student existing access token immediately rejected (403)');

  const blockedLogin = await apiReq('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'rohan.verma@campusone.edu', password: 'CampusOne@123' }),
  });
  assert(blockedLogin.status === 403, 'Blocked student fresh login rejected (403)');

  const unblockRes = await apiReq('/disciplinary', {
    method: 'POST',
    headers: { Authorization: `Bearer ${hodCse.accessToken}` },
    body: JSON.stringify({
      student_id: rohanRec.id,
      action_type: 'unblock',
      reason: 'Stage 6 security verification complete — restoring account',
    }),
  });
  assert(unblockRes.status === 201, 'CSE HOD unblocked CSE student cleanly');

  const restoredLogin = await apiReq('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'rohan.verma@campusone.edu', password: 'CampusOne@123' }),
  });
  assert(restoredLogin.status === 200, 'Unblocked student regains login access cleanly (200)');

  // 7. Admin Record Override validation & immutable AuditLog verification
  const badOverride = await apiReq('/admin/overrides', {
    method: 'POST',
    headers: { Authorization: `Bearer ${admin.accessToken}` },
    body: JSON.stringify({ target_type: 'fine', target_id: 'fake1234', new_value: 'waived', reason: 'no' }),
  });
  assert(badOverride.status === 422, 'Record override rejects short justification (<5 chars) with 422');

  const finesList = (
    await apiReq('/fines', { headers: { Authorization: `Bearer ${admin.accessToken}` } })
  ).body.data.fines;
  if (finesList.length > 0) {
    const sampleFine = finesList[0];
    const origStatus = sampleFine.status;
    const targetStatus = origStatus === 'waived' ? 'unpaid' : 'waived';
    const overrideRes = await apiReq('/admin/overrides', {
      method: 'POST',
      headers: { Authorization: `Bearer ${admin.accessToken}` },
      body: JSON.stringify({
        target_type: 'fine',
        target_id: sampleFine.id,
        new_value: targetStatus,
        reason: 'Stage 6 admin override verification audit trail',
      }),
    });
    assert(
      overrideRes.status === 200 && Boolean(overrideRes.body.data.override.audit_log_id),
      'Admin record override applied atomically and returned immutable AuditLog ID',
    );
    // Restore original status
    await apiReq('/admin/overrides', {
      method: 'POST',
      headers: { Authorization: `Bearer ${admin.accessToken}` },
      body: JSON.stringify({
        target_type: 'fine',
        target_id: sampleFine.id,
        new_value: origStatus,
        reason: 'Restoring original status after Stage 6 security verification',
      }),
    });
  }

  const auditLogs = await apiReq('/admin/audit-logs?action=RECORD_OVERRIDE&limit=5', {
    headers: { Authorization: `Bearer ${admin.accessToken}` },
  });
  assert(
    auditLogs.status === 200 && auditLogs.body.data.logs.length >= 1,
    'Admin AuditLog viewer returns filtered RECORD_OVERRIDE entries',
  );

  // 8. Invalid Biometric Device API Key rejected
  const badBio = await apiReq('/attendance/biometric', {
    method: 'POST',
    headers: { 'X-Device-Api-Key': 'wrong-key-attempt' },
    body: JSON.stringify({ device_code: 'BIO-LH201-01', fingerprint_template_ref: 'FP-CSE-001' }),
  });
  assert(badBio.status === 401, 'Invalid biometric X-Device-Api-Key rejected with 401');

  console.log('\nALL STAGE 6 SECURITY & PENETRATION CHECKS PASSED!\n');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
