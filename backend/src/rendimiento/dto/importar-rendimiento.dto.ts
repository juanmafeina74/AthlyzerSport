import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min, ValidateNested } from 'class-validator';

export class PrevisualizarRendimientoDto {
  @IsIn(['WELLNESS', 'ESFUERZO'])
  tipo!: 'WELLNESS' | 'ESFUERZO';

  @IsString()
  @MaxLength(50000)
  csv!: string;

  @IsString()
  @MaxLength(100)
  zona_horaria!: string;
}

export class FilaImportacionDto {
  @IsInt()
  @Min(2)
  numero_fila!: number;

  @IsInt()
  @Min(1)
  id_jugador!: number;

  @IsInt()
  @Min(1)
  id_equipo!: number;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fecha_registro!: string;
}

export class ImportarRendimientoDto extends PrevisualizarRendimientoDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => FilaImportacionDto)
  filas!: FilaImportacionDto[];
}

export class ConsultarRendimientoDto {
  @IsIn(['WELLNESS', 'ESFUERZO'])
  tipo!: 'WELLNESS' | 'ESFUERZO';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id_equipo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id_jugador?: number;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fecha?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  pagina?: number;
}