import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Pet } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  DEFAULT_PET_SPECIES,
  PET_ACCESSORY_CATEGORY,
  PET_CURE_HEALTH,
  PET_TRICKS,
  PetAction,
  PetTrick,
  normalizePetSpecies,
} from './pet.constants';
import {
  PetCooldownError,
  actionCooldownRemaining,
  applyAction,
  applyDecay,
  deriveMood,
} from './pet.logic';

type AccessoryView = { id: string; imageUrl: string | null; name: string | null };

// MVP: una mascota por usuario. El sprite/look lo resuelve el cliente a
// partir de `species`. El decaimiento de stats se calcula perezosamente en
// cada lectura (persistDecay) — no hay job de fondo.
@Injectable()
export class PetService {
  constructor(private prisma: PrismaService) {}

  private serialize(pet: Pet, accessory: AccessoryView | null = null) {
    const { userId: _userId, ...safe } = pet;
    return {
      ...safe,
      accessory,
      mood: deriveMood(pet),
      cooldowns: {
        feed: actionCooldownRemaining(pet, 'feed'),
        water: actionCooldownRemaining(pet, 'water'),
        play: actionCooldownRemaining(pet, 'play'),
      },
    };
  }

  /** Aplica el decaimiento acumulado y lo persiste si hubo cambio. */
  private async persistDecay(pet: Pet): Promise<Pet> {
    const decayed = applyDecay(pet);
    if (decayed === pet) return pet;
    return this.prisma.pet.update({
      where: { id: pet.id },
      data: {
        hunger: decayed.hunger,
        thirst: decayed.thirst,
        happiness: decayed.happiness,
        energy: decayed.energy,
        health: decayed.health,
        sick: decayed.sick,
        lastTickAt: decayed.lastTickAt,
      },
    });
  }

  private async loadOwnedPet(userId: string): Promise<Pet> {
    const pet = await this.prisma.pet.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    if (!pet) throw new NotFoundException('No tienes una mascota');
    return pet;
  }

  // Mascotas "sacadas" en una sala: las ven todos los que entran, no solo
  // su dueño. Solo lo visual (especie, nombre, ánimo) + el dueño, para que
  // el cliente sepa a quién seguir.
  async listInRoom(roomId: string) {
    const pets = await this.prisma.pet.findMany({
      where: { activeRoomId: roomId },
      take: 20,
      include: { user: { select: { username: true } } },
    });
    const accessories = await this.loadAccessories(
      pets.map((pet) => pet.accessoryItemId),
    );
    return pets.map((pet) => ({
      id: pet.id,
      species: pet.species,
      name: pet.name,
      mood: deriveMood(pet),
      activeRoomId: pet.activeRoomId,
      ownerUsername: pet.user.username,
      tricks: pet.tricks,
      accessory: pet.accessoryItemId
        ? (accessories.get(pet.accessoryItemId) ?? null)
        : null,
    }));
  }

  async getMyPet(userId: string) {
    const pet = await this.prisma.pet.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    if (!pet) return null;
    return this.serializeWithAccessory(await this.persistDecay(pet));
  }

  private async loadAccessories(ids: Array<string | null>) {
    const wanted = [...new Set(ids.filter((id): id is string => !!id))];
    const map = new Map<string, AccessoryView>();
    if (!wanted.length) return map;
    const items = await this.prisma.item.findMany({
      where: { id: { in: wanted } },
      select: {
        id: true,
        imageUrl: true,
        translations: { select: { name: true }, take: 1 },
      },
    });
    for (const item of items) {
      map.set(item.id, {
        id: item.id,
        imageUrl: item.imageUrl,
        name: item.translations[0]?.name ?? null,
      });
    }
    return map;
  }

  private async serializeWithAccessory(pet: Pet) {
    const accessories = await this.loadAccessories([pet.accessoryItemId]);
    return this.serialize(
      pet,
      pet.accessoryItemId ? (accessories.get(pet.accessoryItemId) ?? null) : null,
    );
  }

  // ====================== TRUCOS ======================

  /** Compra un truco con monedas (una sola vez por mascota). */
  async buyTrick(userId: string, trick: PetTrick) {
    const pet = await this.loadOwnedPet(userId);
    if (pet.tricks.includes(trick)) {
      throw new BadRequestException('Tu mascota ya sabe ese truco');
    }
    const price = PET_TRICKS[trick];
    const updated = await this.prisma.$transaction(async (tx) => {
      const debited = await tx.user.updateMany({
        where: { id: userId, coins: { gte: price } },
        data: { coins: { decrement: price } },
      });
      if (debited.count === 0) {
        throw new BadRequestException('No tienes monedas suficientes');
      }
      await tx.coinTransaction.create({
        data: { userId, amount: -price, reason: `pet-trick:${trick}` },
      });
      return tx.pet.update({
        where: { id: pet.id },
        data: { tricks: { push: trick } },
      });
    });
    return this.serializeWithAccessory(await this.persistDecay(updated));
  }

  /**
   * Hacer un truco en la sala donde está la mascota: devuelve a quién
   * avisar (la sala) o null si no corresponde. No cambia nada guardado.
   */
  async performTrick(userId: string, trick: PetTrick, roomId: string | null) {
    const pet = await this.prisma.pet.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    if (!pet || !roomId || pet.activeRoomId !== roomId) return null;
    if (!pet.tricks.includes(trick)) return null;
    return { petId: pet.id, trick, roomId };
  }

  // ====================== ACCESORIO ======================

  /** Poner (o sacar, con null) un accesorio que el dueño tenga. */
  async setAccessory(userId: string, itemId: string | null) {
    const pet = await this.loadOwnedPet(userId);
    if (itemId) {
      const [owned, item] = await Promise.all([
        this.prisma.userItem.findUnique({
          where: { userId_itemId: { userId, itemId } },
        }),
        this.prisma.item.findUnique({ where: { id: itemId } }),
      ]);
      if (!owned || owned.amount <= 0) {
        throw new BadRequestException('No tienes ese accesorio');
      }
      if (item?.category !== PET_ACCESSORY_CATEGORY) {
        throw new BadRequestException('Eso no es un accesorio de mascota');
      }
    }
    const updated = await this.prisma.pet.update({
      where: { id: pet.id },
      data: { accessoryItemId: itemId },
    });
    return this.serializeWithAccessory(await this.persistDecay(updated));
  }

  async adopt(
    userId: string,
    input: { species?: string; name?: string; itemId?: string },
  ) {
    const existing = await this.prisma.pet.findFirst({ where: { userId } });
    if (existing) {
      throw new BadRequestException('Ya tienes una mascota');
    }

    let itemId: string | null = null;
    if (input.itemId) {
      // El item debe existir y estar en el inventario del usuario.
      const owned = await this.prisma.userItem.findUnique({
        where: { userId_itemId: { userId, itemId: input.itemId } },
      });
      if (!owned) {
        throw new BadRequestException('No tienes ese item en el inventario');
      }
      itemId = input.itemId;
    }

    const pet = await this.prisma.pet.create({
      data: {
        userId,
        itemId,
        species: normalizePetSpecies(input.species ?? DEFAULT_PET_SPECIES),
        name: (input.name ?? '').trim().slice(0, 24),
      },
    });
    return this.serialize(pet);
  }

  // Compra desde la tienda del juego: cobra coins y crea la mascota.
  async buyFromShop(userId: string, speciesKey: string, name?: string) {
    const species = await this.prisma.petSpeciesConfig.findUnique({
      where: { key: String(speciesKey) },
    });
    if (!species || !species.enabled || !species.shopVisible) {
      throw new NotFoundException('Mascota no disponible');
    }
    const price = species.coinsPrice ?? 0;
    if (price <= 0) {
      throw new BadRequestException('Esta mascota no está a la venta');
    }

    const existing = await this.prisma.pet.findFirst({ where: { userId } });
    if (existing) {
      throw new BadRequestException('Ya tienes una mascota');
    }

    const pet = await this.prisma.$transaction(async (tx) => {
      // Débito condicional (compare-and-swap): dos compras concurrentes no
      // pueden dejar el saldo negativo — mismo patrón que ItemsService.
      const debited = await tx.user.updateMany({
        where: { id: userId, coins: { gte: price } },
        data: { coins: { decrement: price } },
      });
      if (debited.count === 0) {
        throw new BadRequestException('No tienes monedas suficientes');
      }

      await tx.coinTransaction.create({
        data: { userId, amount: -price, reason: `pet:${species.key}` },
      });

      // La unique implícita no existe (permitimos varias en el modelo),
      // pero ya validamos "1 por usuario" arriba; una carrera acá crearía 2
      // — aceptable para el MVP, se puede endurecer con un @@unique después.
      return tx.pet.create({
        data: {
          userId,
          species: species.key,
          name: (name ?? '').trim().slice(0, 24),
        },
      });
    });

    return this.serialize(pet);
  }

  async rename(userId: string, name: string) {
    const pet = await this.loadOwnedPet(userId);
    const updated = await this.prisma.pet.update({
      where: { id: pet.id },
      data: { name: (name ?? '').trim().slice(0, 24) },
    });
    return this.serializeWithAccessory(await this.persistDecay(updated));
  }

  async doAction(userId: string, action: PetAction) {
    const pet = await this.persistDecay(await this.loadOwnedPet(userId));

    let next;
    try {
      next = applyAction(pet, action);
    } catch (err) {
      if (err instanceof PetCooldownError) {
        throw new BadRequestException(
          `Esperá ${Math.ceil(err.remainingMs / 1000)}s antes de repetir`,
        );
      }
      throw err;
    }

    const updated = await this.prisma.pet.update({
      where: { id: pet.id },
      data: {
        hunger: next.hunger,
        thirst: next.thirst,
        happiness: next.happiness,
        energy: next.energy,
        lastFedAt: next.lastFedAt as Date,
        lastWateredAt: next.lastWateredAt as Date,
        lastPlayedAt: next.lastPlayedAt as Date,
      },
    });
    return this.serializeWithAccessory(updated);
  }

  async cure(userId: string) {
    const pet = await this.persistDecay(await this.loadOwnedPet(userId));
    if (!pet.sick) {
      throw new BadRequestException('Tu mascota no está enferma');
    }
    const updated = await this.prisma.pet.update({
      where: { id: pet.id },
      data: { sick: false, health: PET_CURE_HEALTH },
    });
    return this.serializeWithAccessory(updated);
  }

  /** Sacar/guardar la mascota de una sala. `roomId = null` = guardarla. */
  async setActiveRoom(userId: string, roomId: string | null) {
    const pet = await this.loadOwnedPet(userId);
    const updated = await this.prisma.pet.update({
      where: { id: pet.id },
      data: { activeRoomId: roomId },
    });
    return this.serializeWithAccessory(await this.persistDecay(updated));
  }

  async release(userId: string) {
    const pet = await this.loadOwnedPet(userId);
    await this.prisma.pet.delete({ where: { id: pet.id } });
    return { released: true };
  }
}
