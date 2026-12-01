import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ReorderDto } from '../../common/dto/reorder.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { PremiumAccessService } from '../premium-access/premium-access.service';

export interface LessonRequester {
  userId?: string;
  role?: Role;
  // Toggle solo-admin (header X-Admin-Bypass-Locks) para revisar contenido
  // sin respetar el candado de progresión.
  bypassLocks?: boolean;
}

@Injectable()
export class LessonService {
  constructor(
    private prisma: PrismaService,
    private readonly premiumAccessService: PremiumAccessService,
  ) {}

  async createLesson(dto: CreateLessonDto) {
    const course = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
      select: { id: true },
    });
    if (!course) {
      throw new NotFoundException(`Curso ${dto.courseId} no encontrado`);
    }

    return this.prisma.lesson.create({
      data: {
        course: {
          connect: { id: dto.courseId },
        },
        order: dto.order,
        type: dto.type || 'TEXT',
        status: dto.status,
        experience: dto.experience ?? 50,
        coins: dto.coins ?? 10,

        translations: {
          create: dto.translations.map((t) => ({
            language: {
              connect: { code: t.languageCode },
            },
            title: t.title,
            description: t.description ?? null,
            section: t.section?.trim() || null,
            content: (t.content as Prisma.InputJsonValue) ?? undefined, // null está permitido en Json?
          })),
        },
      },

      include: {
        translations: {
          include: { language: true },
        },
        exercises: true, // opcional, pero útil
      },
    });
  }

  async getAdminLessons() {
    return this.prisma.lesson.findMany({
      include: {
        course: {
          include: {
            translations: {
              include: { language: true },
            },
            module: {
              include: {
                translations: {
                  include: { language: true },
                },
              },
            },
          },
        },
        translations: {
          include: { language: true },
        },
        exercises: {
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { order: 'asc' },
    });
  }

  async getAdminLessonById(id: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: {
        course: true,
        translations: {
          include: { language: true },
        },
        exercises: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lección no encontrada');
    }

    return lesson;
  }

  async getAllLessons(lang: string = 'es') {
    // Sin guard de auth en esta ruta (GET /lessons es 100% pública): siempre
    // filtra a publicado, sin excepción para admins — para vista de admin
    // usar GET /lessons/admin, que sí trae todo sin filtrar.
    const lessons = await this.prisma.lesson.findMany({
      where: { status: 'PUBLISHED', course: { status: 'PUBLISHED' } },
      include: {
        translations: {
          include: { language: true },
        },
        course: true,
        exercises: {
          where: { status: 'PUBLISHED' },
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { order: 'asc' },
    });

    return lessons.map((lesson) => {
      const translation =
        lesson.translations.find((t) => t.language.code === lang) ||
        lesson.translations.find((t) => t.language.code === 'es') ||
        lesson.translations[0];

      return {
        id: lesson.id,
        courseId: lesson.courseId,
        order: lesson.order,
        type: lesson.type,
        experience: lesson.experience,
        coins: lesson.coins,
        title: translation?.title ?? null,
        description: translation?.description ?? null,
        content: translation?.content ?? null,
        course: lesson.course,
        exercises: lesson.exercises,
      };
    });
  }

  async getLessonsByCourse(
    courseId: string,
    lang: string = 'es',
    requester: LessonRequester = {},
  ) {
    const isAdmin = requester.role === Role.ADMIN;

    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { difficulty: true },
    });
    if (!course) throw new NotFoundException('Curso no encontrado');

    const lessons = await this.prisma.lesson.findMany({
      where: isAdmin ? { courseId } : { courseId, status: 'PUBLISHED' },
      orderBy: { order: 'asc' },
      include: {
        translations: {
          include: { language: true },
        },
        exercises: {
          where: isAdmin ? undefined : { status: 'PUBLISHED' },
          orderBy: { order: 'asc' },
        },
      },
    });

    const progressionLocked =
      await this.premiumAccessService.getProgressionLockedLessonIds({
        courseId,
        userId: requester.userId,
        role: requester.role,
        bypass: requester.bypassLocks,
        lessons: lessons.map((l) => ({
          id: l.id,
          exercises: l.exercises.map((e) => ({ id: e.id, type: e.type })),
        })),
      });
    const premiumLocked =
      await this.premiumAccessService.getPremiumLockedLessonIds({
        difficulty: course.difficulty,
        userId: requester.userId,
        role: requester.role,
        lessons,
      });

    return lessons.map((lesson) => {
      const translation =
        lesson.translations.find((t) => t.language.code === lang) ||
        lesson.translations.find((t) => t.language.code === 'es') ||
        lesson.translations[0];

      const needsPro = premiumLocked.has(lesson.id);
      const locked = needsPro || progressionLocked.has(lesson.id);

      return {
        id: lesson.id,
        courseId: lesson.courseId,
        order: lesson.order,
        type: lesson.type,
        experience: lesson.experience,
        coins: lesson.coins,
        title: translation?.title ?? null,
        description: translation?.description ?? null,
        // La lectura (teoría) es pública aunque la lección esté bloqueada por
        // progresión: el candado solo frena ejercicios, XP y avance. Así
        // cualquier visitante (y Google) puede leer el curso completo.
        content: translation?.content ?? null,
        locked,
        lockedReason: needsPro
          ? ('premium' as const)
          : locked
            ? ('progression' as const)
            : undefined,
        exercises: lesson.exercises,
      };
    });
  }

  async getLessonById(
    id: string,
    lang: string = 'es',
    requester: LessonRequester = {},
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: {
        translations: {
          include: { language: true },
        },
        course: true,
        exercises: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!lesson || (lesson.status !== 'PUBLISHED' && requester.role !== Role.ADMIN)) {
      throw new NotFoundException('Lección no encontrada');
    }

    const translation =
      lesson.translations.find((t) => t.language.code === lang) ||
      lesson.translations.find((t) => t.language.code === 'es') ||
      lesson.translations[0];

    const premiumLocked = await this.premiumAccessService.isLessonLocked({
      courseId: lesson.courseId,
      lessonOrder: lesson.order,
      freeLimit: lesson.course.freeLimit,
      userId: requester.userId,
      role: requester.role,
    });
    const progressionLocked =
      await this.premiumAccessService.isLessonProgressionLocked({
        courseId: lesson.courseId,
        lessonId: lesson.id,
        lessonOrder: lesson.order,
        userId: requester.userId,
        role: requester.role,
        bypass: requester.bypassLocks,
      });
    const locked = premiumLocked || progressionLocked;
    const lockedReason = premiumLocked
      ? ('premium' as const)
      : progressionLocked
        ? ('progression' as const)
        : undefined;

    return {
      id: lesson.id,
      courseId: lesson.courseId,
      order: lesson.order,
      type: lesson.type,
      experience: lesson.experience,
      coins: lesson.coins,
      title: translation?.title ?? null,
      description: translation?.description ?? null,
      // La teoría es pública siempre: los candados (Pro o progresión) solo
      // frenan los ejercicios y el registro de avance.
      content: translation?.content ?? null,
      locked,
      lockedReason,
      course: lesson.course,
      exercises: lesson.exercises,
    };
  }

  async updateLesson(id: string, dto: UpdateLessonDto) {
    const { translations, ...lessonData } = dto;

    if (translations) {
      for (const t of translations) {
        // upsert (no updateMany): un idioma agregado desde el editor todavía
        // no tiene fila en LessonTranslation, así que un updateMany matchea 0
        // filas y la traducción nueva se perdía en silencio al guardar.
        const language = await this.prisma.language.findUnique({
          where: { code: t.languageCode },
          select: { id: true },
        });
        if (!language) {
          throw new NotFoundException(
            `Idioma "${t.languageCode}" no encontrado`,
          );
        }
        await this.prisma.lessonTranslation.upsert({
          where: {
            lessonId_languageId: { lessonId: id, languageId: language.id },
          },
          update: {
            title: t.title,
            description: t.description ?? null,
            // Sin "section" en el pedido se conserva la que había (los scripts
            // que solo cambian el contenido no la borran); "" la quita.
            section: t.section === undefined ? undefined : t.section.trim() || null,
            content: (t.content as Prisma.InputJsonValue) ?? undefined,
          },
          create: {
            lessonId: id,
            languageId: language.id,
            title: t.title,
            description: t.description ?? null,
            section: t.section?.trim() || null,
            content: (t.content as Prisma.InputJsonValue) ?? undefined,
          },
        });
      }
    }

    return this.prisma.lesson.update({
      where: { id },
      data: {
        order: lessonData.order,
        type: lessonData.type,
        status: lessonData.status,
        experience: lessonData.experience,
        coins: lessonData.coins,
      },
      include: {
        translations: {
          include: { language: true },
        },
        exercises: true,
      },
    });
  }

  async deleteLesson(id: string) {
    return this.prisma.lesson.delete({
      where: { id },
    });
  }

  // Sin constraint único en (courseId, order) — no hace falta un "swap" de
  // dos pasos para evitar colisiones, un update en paralelo por fila alcanza.
  async reorderLessons(dto: ReorderDto) {
    await this.prisma.$transaction(
      dto.items.map((item) =>
        this.prisma.lesson.update({
          where: { id: item.id },
          data: { order: item.order },
        }),
      ),
    );
    return { success: true };
  }
}
