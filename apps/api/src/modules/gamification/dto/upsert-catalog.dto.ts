import { Prisma } from '@prisma/client';
import { Allow, IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

// Ver upsert-mission.dto.ts: sin decoradores el ValidationPipe rechaza todo.
export class UpsertCatalogDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() icon?: string;
  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsString() rarity?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsString() startsAt?: string | null;
  @IsOptional() @IsString() endsAt?: string | null;
  @IsOptional() @Allow() metadata?: Prisma.InputJsonValue;
}
