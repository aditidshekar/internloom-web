const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const updated = await prisma.student.update({
    where: { email: 'aditid.cs24@bmsce.ac.in' },
    data: { emailVerified: true, otpCode: null, otpExpiresAt: null },
  });
  console.log('✅ Email verified in DB for:', updated.email, '| emailVerified:', updated.emailVerified);
}

main()
  .catch((e) => console.error('❌ Error:', e.message))
  .finally(() => prisma.$disconnect());
