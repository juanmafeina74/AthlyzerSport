import { IsDateString, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateLesionDto {
  @IsOptional()
  @IsDateString()
  fecha_inicio?: string;

  @IsOptional()
  @IsDateString()
  fecha_fin?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  tipo_lesion?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  zona_corporal?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  gravedad?: string;

  @IsOptional()
  @IsString()
  observaciones?: string;
}
