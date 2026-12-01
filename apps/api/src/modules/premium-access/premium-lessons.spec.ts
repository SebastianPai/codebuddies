import { Role } from '@prisma/client';
import { PremiumAccessService } from './premium-access.service';
import { effectiveFreeLimit, freeLessonCount } from './premium-lessons';

const ENV = { ...process.env };
const on = () => {
  process.env.WOMPI_PUBLIC_KEY = 'pub_prod_x';
  process.env.WOMPI_INTEGRITY_SECRET = 'x';
  process.env.PREMIUM_LESSONS_FROM = '2026-12-01T00:00:00Z';
};

function service(o: { createdAt?: string; pro?: boolean; difficulty?: string; total?: number; earlier?: number } = {}) {
  const count = jest.fn(async ({ where }: any) =>
    where.order ? (o.earlier ?? 0) : (o.total ?? 21),
  );
  return new PremiumAccessService({
    user: { findUnique: async () => ({ createdAt: new Date(o.createdAt ?? '2026-12-05') }) },
    premiumSubscription: { findFirst: async () => (o.pro ? { id: 's' } : null) },
    course: { findUnique: async () => ({ difficulty: o.difficulty ?? 'EASY' }) },
    lesson: { count },
  } as any);
}
const ask = (s: PremiumAccessService, extra = {}) =>
  s.isLessonLocked({ courseId: 'c', lessonOrder: 1, freeLimit: 2, userId: 'u', ...extra });

describe('70/50 de lecciones con Pro', () => {
  beforeEach(on);
  afterEach(() => {
    process.env = { ...ENV };
  });

  it('reparte como se acordó', () => {
    expect(freeLessonCount('EASY', 21)).toBe(15);
    expect(freeLessonCount('MEDIUM', 17)).toBe(8);
    expect(freeLessonCount('MEDIUM', 22)).toBe(11);
    expect(freeLessonCount('HARD', 10)).toBe(5);
  });

  it('cuenta nueva: la 15 abierta y la 16 con Pro', async () => {
    expect(await ask(service({ earlier: 14 }))).toBe(false);
    expect(await ask(service({ earlier: 15 }))).toBe(true);
    expect(await ask(service({ difficulty: 'MEDIUM', total: 17, earlier: 8 }))).toBe(true);
  });

  it('no aplica a Pro, admin, invitados ni cuentas anteriores', async () => {
    const last = { earlier: 20 };
    expect(await ask(service({ ...last, pro: true }))).toBe(false);
    expect(await ask(service(last), { role: Role.ADMIN })).toBe(false);
    expect(await ask(service(last), { userId: undefined })).toBe(false);
    expect(await ask(service({ ...last, createdAt: '2026-11-30' }))).toBe(false);
  });

  it('apagado sin fecha, con fecha mala o con llaves de prueba', async () => {
    for (const [k, v] of [
      ['PREMIUM_LESSONS_FROM', ''],
      ['PREMIUM_LESSONS_FROM', 'hola'],
      ['WOMPI_PUBLIC_KEY', 'pub_test_x'],
      ['WOMPI_INTEGRITY_SECRET', ''],
    ]) {
      on();
      process.env[k] = v;
      expect(await ask(service({ earlier: 20 }))).toBe(false);
      expect(effectiveFreeLimit({ difficulty: 'EASY', freeLimit: 21 }, 21)).toBe(21);
    }
  });

  it('la lista del curso marca las mismas lecciones', async () => {
    const lessons = Array.from({ length: 17 }, (_, i) => ({ id: `l${i + 1}` }));
    const ids = await service().getPremiumLockedLessonIds({ difficulty: 'MEDIUM', userId: 'u', lessons });
    expect(ids.size).toBe(9);
    expect(ids.has('l8')).toBe(false);
    expect(ids.has('l9')).toBe(true);
  });
});
