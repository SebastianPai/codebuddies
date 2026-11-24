import { Prisma } from '@prisma/client';
import { Allow, IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

// Ver upsert-mission.dto.ts: sin decoradores el ValidationPipe rechaza todo.
export class UpsertRewardBundleDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsOptional() @IsString() description?: string;
  @Allow() rewards!: Prisma.InputJsonValue;
  @IsOptional() @IsBoolean() active?: boolean;
}
