const fetch = require('node-fetch'); // we can just use native fetch in node 18+

async function main() {
  const loginRes = await fetch('http://localhost:4000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'hiring@acmecorp.com', password: 'DemoPass123!', actorType: 'COMPANY' })
  });
  const loginData = await loginRes.json();
  const token = loginData.data.accessToken;

  const res = await fetch('http://localhost:4000/api/listings', {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      title: "intern",
      description: "fkljsdf",
      location: "REMOTE",
      applicationDeadline: "2026-01-10T00:00:00.000Z",
      maxApplicants: 50,
      stipend: 20000,
      requiredSkills: ["Java", "PostgreSQL"],
      preferredSkills: ["Node.js", "TypeScript", "React.js", "Python"]
    })
  });
  const data = await res.json();
  console.log('Result:', data);
}

main().catch(console.error);
