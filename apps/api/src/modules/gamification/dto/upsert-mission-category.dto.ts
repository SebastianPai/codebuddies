import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

// Ver upsert-mission.dto.ts: sin decoradores el ValidationPipe rechaza todo.
export class UpsertMissionCategoryDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() icon?: string;
  @IsOptional() @IsString() color?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsNumber() sortOrder?: number;
}
