import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import path from 'node:path';
import { AppModule } from './app.module.js';
import { GlobalExceptionFilter } from './common/global-exception.filter.js';
import { PrismaService } from './prisma/prisma.service.js';
import { seedDefaultAuthData } from './auth/auth.seed.js';
import { configureTrustedReverseProxy } from './common/trust-proxy.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureTrustedReverseProxy(app);
  const prisma = app.get(PrismaService);

  // Security: Apply Helmet middleware with CSP and other headers
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"], // Tailwind requires unsafe-inline
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", 'http://localhost:5173', 'ws://localhost:5173'], // Frontend dev URLs
          fontSrc: ["'self'"],
          frameSrc: ["'none'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
        },
      },
      hsts: {
        maxAge: 31536000, // 1 year
        includeSubDomains: true,
        preload: true,
      },
      noSniff: true,
      xssFilter: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  app.setGlobalPrefix('api');
  app.useStaticAssets(path.resolve(process.cwd(), 'uploads'), { prefix: '/uploads/' });
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  if (process.env.NODE_ENV !== 'production') {
    app.enableCors({
      origin: [/^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):5173$/, /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}:5173$/],
      credentials: true,
    });
  }

  await seedDefaultAuthData(prisma);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
