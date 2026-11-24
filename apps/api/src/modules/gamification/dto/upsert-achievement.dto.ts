import { Prisma } from '@prisma/client';
import { Allow, IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

// Ver upsert-mission.dto.ts: sin decoradores el ValidationPipe rechaza todo.
export class UpsertAchievementDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsString() description!: string;
  @IsOptional() @IsString() icon?: string;
  @IsOptional() @IsString() imageUrl?: string;
  @IsString() @IsNotEmpty() condition!: string;
  @IsOptional() @IsNumber() requiredValue?: number;
  @IsOptional() @IsBoolean() visible?: boolean;
  @IsOptional() @IsNumber() sortOrder?: number;
  @IsOptional() @Allow() rewards?: Prisma.InputJsonValue;
  @IsOptional() @Allow() metadata?: Prisma.InputJsonValue;
}
