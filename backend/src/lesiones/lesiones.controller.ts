import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { CambiarFaseDto } from './dto/cambiar-fase.dto.js';
import { CreateLesionDto } from './dto/create-lesion.dto.js';
import { UpdateLesionDto } from './dto/update-lesion.dto.js';
import { LesionesService } from './lesiones.service.js';

@Controller('lesiones')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'usuario')
export class LesionesController {
  constructor(private readonly lesionesService: LesionesService) {}

  @Get()
  findAll(@Query('id_equipo') id_equipo?: string) {
    const equipoId = id_equipo ? parseInt(id_equipo, 10) : undefined;
    return this.lesionesService.findAll(equipoId);
  }

  @Post()
  create(@Body() data: CreateLesionDto) {
    return this.lesionesService.create(data);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) idLesion: number, @Body() data: UpdateLesionDto) {
    return this.lesionesService.update(idLesion, data);
  }

  @Delete(':id')
  delete(@Param('id', ParseIntPipe) idLesion: number) {
    return this.lesionesService.delete(idLesion);
  }

  @Patch(':id/fase')
  cambiarFaseReadaptacion(@Param('id', ParseIntPipe) idLesion: number, @Body() data: CambiarFaseDto) {
    return this.lesionesService.actualizarFase(idLesion, data.fase);
  }
}