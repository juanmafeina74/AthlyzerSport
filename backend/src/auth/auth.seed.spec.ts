import { PrismaService } from '../prisma/prisma.service.js';
import { seedDefaultAuthData } from './auth.seed.js';

describe('seedDefaultAuthData in production', () => {
  it('seeds role records but does not create, update, or overwrite demo accounts', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const prisma = {
      rol: {
        upsert: vi.fn().mockResolvedValue({}),
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({ id_rol: 1, nombre: 'admin' })
          .mockResolvedValueOnce({ id_rol: 2, nombre: 'usuario' })
          .mockResolvedValueOnce({ id_rol: 3, nombre: 'jugador' }),
      },
      usuario: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        upsert: vi.fn(),
      },
    } as unknown as PrismaService & {
      rol: { upsert: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn> };
      usuario: {
        findUnique: ReturnType<typeof vi.fn>;
        create: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
        upsert: ReturnType<typeof vi.fn>;
      };
    };

    try {
      await seedDefaultAuthData(prisma);
      expect(prisma.rol.upsert).toHaveBeenCalledTimes(3);
      expect(prisma.usuario.create).not.toHaveBeenCalled();
      expect(prisma.usuario.update).not.toHaveBeenCalled();
      expect(prisma.usuario.upsert).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
