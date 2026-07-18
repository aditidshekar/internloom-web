const bcrypt = require('bcrypt');
const prisma = require('../src/config/db');

async function main() {
  const passwordHash = await bcrypt.hash('DemoPass123!', 10);

  const company = await prisma.company.upsert({
    where: { email: 'hiring@acmecorp.com' },
    update: {
      passwordHash,
      companyName: 'Acme Corp',
      isPreApproved: true,
    },
    create: {
      email: 'hiring@acmecorp.com',
      passwordHash,
      companyName: 'Acme Corp',
      isPreApproved: true, // pre-approved so its listings can go Active without an admin flow
    },
  });

  // A handful of common skills so listings/profile endpoints have something to reference immediately.
  const skillNames = ['react.js', 'node.js', 'python', 'sql', 'typescript', 'aws', 'docker', 'graphql'];
  await Promise.all(
    skillNames.map((name) => prisma.skill.upsert({ where: { name }, update: {}, create: { name } }))
  );

  console.log('Seeded pre-approved demo company:', company.email, '(password: DemoPass123!)');
  console.log('Seeded skills:', skillNames.join(', '));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
