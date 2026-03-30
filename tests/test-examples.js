/**
 * Access Code API — Test examples using fetch (browser / Node 18+)
 * Replace the constants below with your actual values.
 */

const BASE_URL = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec';
const SECRET   = 'YOUR_SECRET_KEY';
const CODE     = 'CODE-001';
const NAME     = 'Jean Dupont';

// ─── Helper ──────────────────────────────────────────────────────────────────

async function request(label, url, options) {
  console.log(`\n${'═'.repeat(50)}`);
  console.log(` ${label}`);
  console.log('═'.repeat(50));
  try {
    const res = await fetch(url, options);
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
    return data;
  } catch (err) {
    console.error('Request failed:', err.message);
  }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

async function runTests() {
  // 1. Validate code (should be valid)
  await request(
    '1. GET — Validate code (expect valid)',
    `${BASE_URL}?action=validate&accessCode=${encodeURIComponent(CODE)}&secret=${encodeURIComponent(SECRET)}`
  );

  // 2. Mark code as used
  await request(
    '2. POST — Mark code as used',
    BASE_URL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'markUsed',
        accessCode: CODE,
        name: NAME,
        secret: SECRET
      })
    }
  );

  // 3. Validate again (should be used)
  await request(
    '3. GET — Validate code (expect used)',
    `${BASE_URL}?action=validate&accessCode=${encodeURIComponent(CODE)}&secret=${encodeURIComponent(SECRET)}`
  );

  // 4. Attempt reuse (should fail)
  await request(
    '4. POST — Attempt reuse (expect error)',
    BASE_URL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'markUsed',
        accessCode: CODE,
        name: 'Autre Personne',
        secret: SECRET
      })
    }
  );

  // 5. Invalid code
  await request(
    '5. GET — Invalid code (expect invalid)',
    `${BASE_URL}?action=validate&accessCode=FAKE-999&secret=${encodeURIComponent(SECRET)}`
  );

  // 6. Wrong secret
  await request(
    '6. POST — Wrong secret (expect unauthorized)',
    BASE_URL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'markUsed',
        accessCode: CODE,
        name: 'Hacker',
        secret: 'wrong_key'
      })
    }
  );
}

runTests();
