import { PremiumAccessService } from './premium-access.service';

// Sin cuenta se practican las 3 primeras lecciones de un curso (y sus ejercicios).
// Las recompensas siguen exigiendo cuenta: los envíos tienen JwtAuthGuard.
describe('PremiumAccessService — visitante sin cuenta', () => {
  const prisma = {
    completion: { findMany: jest.fn(), count: jest.fn() },
    lesson: { count: jest.fn(), findFirst: jest.fn() },
  };
  const service = new PremiumAccessService(prisma as any);
  const lessons = [
    { id: 'l1', exercises: [{ id: 'e1', type: 'QUIZ' }, { id: 'e2', type: 'CODE' }] },
    { id: 'l2', exercises: [{ id: 'e3', type: 'CODE' }] },
    { id: 'l3', exercises: [] },
    { id: 'l4', exercises: [{ id: 'e4', type: 'CODE' }] },
    { id: 'l5', exercises: [] },
  ];

  beforeEach(() => jest.clearAllMocks());

  it('en la lista del curso: las 3 primeras lecciones abiertas, el resto cerrado', async () => {
    const state = await service.getCourseProgressionState({ lessons });
    expect([...state.lockedLessons]).toEqual(['l4', 'l5']);
    expect([...state.lockedExercises]).toEqual(['e4']);
    expect(prisma.completion.findMany).not.toHaveBeenCalled();
  });

  it('una lección suelta: abierta si hay menos de 3 publicadas antes', async () => {
    prisma.lesson.count.mockResolvedValueOnce(0);
    expect(await service.isLessonProgressionLocked({ courseId: 'c', lessonId: 'l1', lessonOrder: 1 })).toBe(false);
    prisma.lesson.count.mockResolvedValueOnce(2);
    expect(await service.isLessonProgressionLocked({ courseId: 'c', lessonId: 'l3', lessonOrder: 3 })).toBe(false);
    prisma.lesson.count.mockResolvedValueOnce(3);
    expect(await service.isLessonProgressionLocked({ courseId: 'c', lessonId: 'l4', lessonOrder: 4 })).toBe(true);
  });
});
