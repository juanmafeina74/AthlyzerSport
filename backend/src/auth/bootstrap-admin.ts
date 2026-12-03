import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { isEmail } from 'class-validator';

const SALT_ROUNDS = 12;

export interface BootstrapAdminConfig {
  nombre: string;
  email: string;
  password: string;
}

export function readBootstrapAdminConfig(
  env: NodeJS.ProcessEnv,
): BootstrapAdminConfig {
  const nombre = env.BOOTSTRAP_ADMIN_NAME?.trim();
  const email = env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!nombre || !email || !password?.trim()) {
    throw new Error(
      'BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD are required.',
    );
  }
  if (nombre.length > 100 || email.length > 150 || !isEmail(email)) {
    throw new Error('Bootstrap administrator name or email is invalid.');
  }
  if (password.length < 12) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must contain at least 12 characters.');
  }

  return { nombre, email, password };
}

export async function bootstrapAdministrator(
  prisma: PrismaService,
  config: BootstrapAdminConfig,
) {
  const passwordHash = await bcrypt.hash(config.password, SALT_ROUNDS);

  return prisma.$transaction(
    async (transaction) => {
      const existingAdmin = await transaction.usuario.findFirst({
        where: { rol: { nombre: 'admin' } },
        select: { id_usuario: true },
      });
      if (existingAdmin) {
        throw new Error(
          'An administrator already exists; bootstrap will not modify users.',
        );
      }

      const existingEmail = await transaction.usuario.findUnique({
        where: { email: config.email },
        select: { id_usuario: true },
      });
      if (existingEmail) {
        throw new Error('The bootstrap email already belongs to an existing user.');
      }

      const adminRole = await transaction.rol.findUnique({
        where: { nombre: 'admin' },
      });
      if (!adminRole) {
        throw new Error('The admin role does not exist; deploy the migrations first.');
      }

      return transaction.usuario.create({
        data: {
          nombre: config.nombre,
          email: config.email,
          password_hash: passwordHash,
          id_rol: adminRole.id_rol,
          activo: true,
        },
        select: { id_usuario: true, email: true },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
