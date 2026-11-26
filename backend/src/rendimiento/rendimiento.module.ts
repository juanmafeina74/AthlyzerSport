import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RendimientoController } from './rendimiento.controller.js';
import { RendimientoService } from './rendimiento.service.js';

@Module({ imports: [AuthModule], controllers: [RendimientoController], providers: [RendimientoService, PrismaService] })
export class RendimientoModule {}