import type { NestExpressApplication } from '@nestjs/platform-express';

export const TRUSTED_REVERSE_PROXY_IP = '172.30.0.2';

export function configureTrustedReverseProxy(
  app: Pick<NestExpressApplication, 'set'>,
) {
  app.set('trust proxy', TRUSTED_REVERSE_PROXY_IP);
}
