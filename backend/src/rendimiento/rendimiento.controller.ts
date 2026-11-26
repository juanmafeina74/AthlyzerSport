import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import type { JwtUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ConsultarRendimientoDto, ImportarRendimientoDto, PrevisualizarRendimientoDto } from './dto/importar-rendimiento.dto.js';
import { RendimientoService } from './rendimiento.service.js';

@Controller('rendimiento')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class RendimientoController {
  constructor(private readonly rendimiento: RendimientoService) {}

  @Get('catalogo')
  catalogo() { return this.rendimiento.catalogo(); }

  @Get()
  consultar(@Query() query: ConsultarRendimientoDto) { return this.rendimiento.consultar(query); }

  @Post('previsualizar')
  previsualizar(@Body() data: PrevisualizarRendimientoDto) { return this.rendimiento.previsualizar(data); }

  @Post('importar')
  importar(@Body() data: ImportarRendimientoDto, @Req() request: Request & { user: JwtUser }) {
    return this.rendimiento.importar(data, request.user.id_usuario);
  }
}