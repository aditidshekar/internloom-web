/**
 * Bonus B — Concurrent Apply Stress Test
 * Spawns N concurrent HTTP POST requests to apply for the same listing.
 * Demonstrates that exactly one succeeds (or cap-many succeed) thanks to
 * the unique constraint + Prisma transaction.
 *
 * Usage:
 *   node scripts/concurrent-apply.js <JWT_TOKEN> <LISTING_ID> [N=10]
 *
 * Example:
 *   node scripts/concurrent-apply.js "eyJhbG..." "cm9zdDE..." 20
 */

const http = require('http');

const BASE_URL = process.env.BASE_URL || 'http://localhost:4000';
const [,, token, listingId, countArg] = process.argv;

if (!token || !listingId) {
  console.error('Usage: node scripts/concurrent-apply.js <JWT_TOKEN> <LISTING_ID> [N=10]');
  process.exit(1);
}

const N = parseInt(countArg) || 10;

function postApplication(token, listingId) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ listingId });
    const url = new URL('/api/applications', BASE_URL);

    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port || 4000,
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          Authorization: `Bearer ${token}`,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve({ status: res.statusCode, body: data }));
      }
    );
    req.on('error', (err) => resolve({ status: 0, body: err.message }));
    req.write(body);
    req.end();
  });
}

async function main() {
  console.log(`\n🚀 Sending ${N} concurrent POST /api/applications for listing: ${listingId}\n`);

  const promises = Array.from({ length: N }, () => postApplication(token, listingId));
  const results = await Promise.all(promises);

  let successes = 0;
  let conflicts = 0;
  let other = 0;

  results.forEach((r, i) => {
    if (r.status === 201) {
      successes++;
      console.log(`  [${i + 1}] ✅ 201 CREATED`);
    } else if (r.status === 409) {
      conflicts++;
      console.log(`  [${i + 1}] ⚠️  409 CONFLICT (duplicate)`);
    } else {
      other++;
      const parsed = (() => { try { return JSON.parse(r.body).error?.message; } catch { return r.body; } })();
      console.log(`  [${i + 1}] ❌ ${r.status} — ${parsed}`);
    }
  });

  console.log(`\n📊 Results:`);
  console.log(`   Successes : ${successes}`);
  console.log(`   Conflicts : ${conflicts}`);
  console.log(`   Other     : ${other}`);
  console.log(`\n✅ Exactly 1 application should succeed per student (unique constraint enforced).`);
}

main().catch(console.error);
