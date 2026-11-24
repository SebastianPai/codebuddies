import { MissionCadence, MissionVisibility, Prisma } from '@prisma/client';
import { Allow, IsBoolean, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

// main.ts usa ValidationPipe con whitelist + forbidNonWhitelisted: sin estos
// decoradores TODAS las propiedades se rechazaban y guardar una misión desde
// /admin/gamification devolvía 400 sin avisar.
export class UpsertMissionDto {
  @IsOptional() @IsString() categoryId?: string | null;
  @IsString() @IsNotEmpty() name!: string;
  @IsString() description!: string;
  @IsOptional() @IsString() icon?: string;
  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsEnum(MissionCadence) cadence?: MissionCadence;
  @IsString() @IsNotEmpty() condition!: string;
  @IsOptional() @IsNumber() requiredValue?: number;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsEnum(MissionVisibility) visibility?: MissionVisibility;
  @IsOptional() @IsBoolean() repeatable?: boolean;
  @IsOptional() @IsString() startsAt?: string | null;
  @IsOptional() @IsString() endsAt?: string | null;
  @IsOptional() @IsNumber() sortOrder?: number;
  @IsOptional() @Allow() rewards?: Prisma.InputJsonValue;
  @IsOptional() @IsString() rewardBundleId?: string | null;
  @IsOptional() @IsBoolean() notifyUsers?: boolean;
  @IsOptional() @Allow() dependencies?: Prisma.InputJsonValue;
  @IsOptional() @Allow() metadata?: Prisma.InputJsonValue;
}
