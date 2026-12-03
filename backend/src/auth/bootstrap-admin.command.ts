import { seedDefaultAuthData } from './auth.seed.js';
import { bootstrapAdministrator, readBootstrapAdminConfig } from './bootstrap-admin.js';
import { PrismaService } from '../prisma/prisma.service.js';

async function main() {
  if (process.env.NODE_ENV !== 'production') {
    throw new Error('Administrator bootstrap is only available in production.');
  }

  const config = readBootstrapAdminConfig(process.env);
  const prisma = new PrismaService();

  try {
    await prisma.$connect();
    await seedDefaultAuthData(prisma);
    await bootstrapAdministrator(prisma, config);
    console.info('Administrator bootstrap completed.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unexpected bootstrap failure.';
  console.error(message);
  process.exitCode = 1;
});
