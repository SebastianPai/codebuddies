import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

// Vista previa del editor de templates: lo que está escrito en el formulario
// (aunque no esté guardado) envuelto en el diseño de marca.
export class PreviewEmailDto {
  @IsString()
  @MaxLength(300)
  subject: string;

  @IsString()
  @MaxLength(50000)
  body: string;

  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;
}
