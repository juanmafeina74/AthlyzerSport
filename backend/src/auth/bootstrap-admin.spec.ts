import bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { bootstrapAdministrator, readBootstrapAdminConfig } from './bootstrap-admin.js';

function createPrisma() {
  const transactionClient = {
    usuario: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    rol: { findUnique: vi.fn() },
  };
  const transaction = vi.fn(
    async (operation: (client: typeof transactionClient) => Promise<unknown>) =>
      operation(transactionClient),
  );

  return {
    ...transactionClient,
    $transaction: transaction,
  } as unknown as PrismaService & {
    usuario: {
      findFirst: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    rol: { findUnique: ReturnType<typeof vi.fn> };
    $transaction: ReturnType<typeof vi.fn>;
  };
}

const config = {
  nombre: 'AthLyzer Administrator',
  email: 'admin@example.test',
  password: 'a-deployment-secret-password',
};

describe('bootstrapAdministrator', () => {
  it('creates a password-hashed admin without updating any existing account', async () => {
    const prisma = createPrisma();
    prisma.usuario.findFirst.mockResolvedValue(null);
    prisma.usuario.findUnique.mockResolvedValue(null);
    prisma.rol.findUnique.mockResolvedValue({ id_rol: 1, nombre: 'admin' });
    prisma.usuario.create.mockResolvedValue({ id_usuario: 1, email: config.email });

    await bootstrapAdministrator(prisma, config);

    const createCall = prisma.usuario.create.mock.calls[0][0];
    expect(await bcrypt.compare(config.password, createCall.data.password_hash)).toBe(true);
    expect(createCall.data).toMatchObject({
      nombre: config.nombre,
      email: config.email,
      id_rol: 1,
      activo: true,
    });
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });

  it('refuses to proceed when any admin already exists', async () => {
    const prisma = createPrisma();
    prisma.usuario.findFirst.mockResolvedValue({ id_usuario: 5 });

    await expect(bootstrapAdministrator(prisma, config)).rejects.toThrow(
      'An administrator already exists',
    );
    expect(prisma.usuario.create).not.toHaveBeenCalled();
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });

  it('serializes concurrent bootstraps so only one admin can be created', async () => {
    let hasAdmin = false;
    const userEmails = new Set<string>();
    let transactionQueue = Promise.resolve();

    const transactionClient = {
      usuario: {
        findFirst: vi.fn(async () => (hasAdmin ? { id_usuario: 1 } : null)),
        findUnique: vi.fn(
          async ({ where }: { where: { email: string } }) =>
            userEmails.has(where.email) ? { id_usuario: 1 } : null,
        ),
        create: vi.fn(async ({ data }: { data: { email: string } }) => {
          hasAdmin = true;
          userEmails.add(data.email);
          return { id_usuario: 1, email: data.email };
        }),
      },
      rol: {
        findUnique: vi.fn(async () => ({ id_rol: 1, nombre: 'admin' })),
      },
    };

    const transaction = vi.fn(
      async (
        operation: (client: typeof transactionClient) => Promise<unknown>,
        options?: { isolationLevel?: string },
      ) => {
        const previous = transactionQueue;
        let release!: () => void;
        transactionQueue = new Promise<void>((resolve) => {
          release = resolve;
        });
        await previous;
        try {
          expect(options?.isolationLevel).toBe('Serializable');
          return await operation(transactionClient);
        } finally {
          release();
        }
      },
    );
    const prisma = { $transaction: transaction } as unknown as PrismaService;

    const results = await Promise.allSettled([
      bootstrapAdministrator(prisma, config),
      bootstrapAdministrator(prisma, {
        ...config,
        email: 'second-admin@example.test',
      }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(transactionClient.usuario.create).toHaveBeenCalledTimes(1);
    expect(transaction).toHaveBeenCalledTimes(2);
  });

  it('refuses an email already used by a non-admin account', async () => {
    const prisma = createPrisma();
    prisma.usuario.findFirst.mockResolvedValue(null);
    prisma.usuario.findUnique.mockResolvedValue({ id_usuario: 8 });

    await expect(bootstrapAdministrator(prisma, config)).rejects.toThrow(
      'already belongs to an existing user',
    );
    expect(prisma.usuario.create).not.toHaveBeenCalled();
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });
});

describe('readBootstrapAdminConfig', () => {
  it('requires explicit deployment values and normalizes only the name and email', () => {
    expect(() => readBootstrapAdminConfig({})).toThrow('are required');
    expect(
      readBootstrapAdminConfig({
        BOOTSTRAP_ADMIN_NAME: '  Initial Admin  ',
        BOOTSTRAP_ADMIN_EMAIL: '  ADMIN@example.test ',
        BOOTSTRAP_ADMIN_PASSWORD: '  secret-password-with-spaces  ',
      }),
    ).toEqual({
      nombre: 'Initial Admin',
      email: 'admin@example.test',
      password: '  secret-password-with-spaces  ',
    });
  });

  it('rejects a short password', () => {
    expect(() =>
      readBootstrapAdminConfig({
        BOOTSTRAP_ADMIN_NAME: 'Initial Admin',
        BOOTSTRAP_ADMIN_EMAIL: 'admin@example.test',
        BOOTSTRAP_ADMIN_PASSWORD: 'too-short',
      }),
    ).toThrow('at least 12 characters');
  });

  it('rejects an invalid email address', () => {
    expect(() =>
      readBootstrapAdminConfig({
        BOOTSTRAP_ADMIN_NAME: 'Initial Admin',
        BOOTSTRAP_ADMIN_EMAIL: 'admin@',
        BOOTSTRAP_ADMIN_PASSWORD: 'a-valid-deployment-password',
      }),
    ).toThrow('name or email is invalid');
  });
});
