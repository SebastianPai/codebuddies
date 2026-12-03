import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { InteractionType, WallSide } from '@prisma/client';
import { ROOM_MAX_ELEVATION } from '@codebuddies/world-objects';
import { Type } from 'class-transformer';

export class PlaceItemDto {
  @IsString()
  roomId!: string;

  @IsString()
  itemId!: string;

  @IsNumber()
  x!: number;

  @IsNumber()
  y!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(3)
  rotation?: number;

  @IsOptional()
  @IsEnum(WallSide)
  wallSide?: WallSide;

  @IsOptional()
  @IsNumber()
  wallOffset?: number;

  // Color elegido antes de colocar (solo items colorable).
  @IsOptional()
  @IsInt()
  color?: number | null;

  // Altura pedida para pegar un bloque al costado de otro, flotando (ver
  // RoomItemsService.placeItem). Sin esto se coloca en el suelo o apilado.
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(ROOM_MAX_ELEVATION)
  elevation?: number;
}

export class MoveItemDto {
  @IsString()
  roomItemId!: string;

  @IsNumber()
  x!: number;

  @IsNumber()
  y!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(3)
  rotation?: number;
}

export class RotateItemDto {
  @IsString()
  roomItemId!: string;
}

export class ColorItemDto {
  @IsString()
  roomItemId!: string;

  // null = quitar el color (sprite original).
  @IsOptional()
  @IsInt()
  color!: number | null;
}

export class RemoveItemDto {
  @IsString()
  roomItemId!: string;
}

export class InteractItemDto {
  @IsString()
  roomItemId!: string;

  @IsEnum(InteractionType)
  interaction!: InteractionType;
}

export class PaintSurfaceDto {
  @IsString()
  roomId!: string;

  @IsString()
  itemId!: string;

  @IsNumber()
  x!: number;

  @IsNumber()
  y!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  width?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  height?: number;

  @IsOptional()
  @IsEnum(WallSide)
  wallSide?: WallSide;
}

// width/height acotan cuántas celdas puede pintar de una sola vez: antes no
// tenían límite y viajaban directo al bucle de paintAllSurface, que además
// confiaba en layoutJson.width/height sin autenticar (ver módulo de layouts).
export class PaintAllSurfaceDto {
  @IsString()
  roomId!: string;

  @IsString()
  itemId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  width?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  height?: number;
}

export class ClearRoomDto {
  @IsString()
  roomId!: string;
}

// Sala de diseño: la sala real que se quiere diseñar; reset = empezar de
// nuevo desde la sala real aunque ya hubiera un diseño a medias.
export class OpenDesignDto {
  @IsString()
  roomId!: string;

  @IsOptional()
  @IsBoolean()
  reset?: boolean;
}

// Copiar y pegar un grupo (una casa entera): ver RoomItemsService.pasteItems.
export class PastePieceDto {
  @IsString()
  itemId!: string;

  @IsInt()
  dx!: number;

  @IsInt()
  dy!: number;

  @IsInt()
  @Min(0)
  @Max(ROOM_MAX_ELEVATION)
  elevation!: number;

  @IsInt()
  @Min(0)
  @Max(3)
  rotation!: number;

  @IsOptional()
  @IsInt()
  color?: number | null;

  @IsString()
  ref!: string;

  @IsOptional()
  @IsString()
  parentRef?: string | null;
}

export class PasteItemsDto {
  @IsString()
  roomId!: string;

  @IsInt()
  x!: number;

  @IsInt()
  y!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(400)
  @ValidateNested({ each: true })
  @Type(() => PastePieceDto)
  pieces!: PastePieceDto[];
}
