import { PrismaClient } from '@prisma/client';
import { seedCodeStudio } from './seed-codestudio';
// El producto no lleva cursos: seed-js-course.ts fue eliminado del repo.
// Para borrar contenido de cursos ya cargado en una base, usar
// prisma/purge-courses.ts.
import { seedLearningGamification } from './seed-learning-gamification';
import { seedPricingPlans } from './seed-pricing-plans';
import { seedBattlePass } from './seed-battle-pass';
import { seedEffectItems } from './seed-effect-items';
import { EMAIL_PRESETS } from '../src/modules/email/email-presets';

const prisma = new PrismaClient();

async function main() {
  console.log('Iniciando seed...');

  // Crear idiomas básicos (upsert para que no duplique si ya existen)
  await prisma.language.upsert({
    where: { code: 'es' },
    update: {},
    create: {
      code: 'es',
      name: 'Español',
      direction: 'ltr',
    },
  });

  await prisma.language.upsert({
    where: { code: 'en' },
    update: {},
    create: {
      code: 'en',
      name: 'English',
      direction: 'ltr',
    },
  });

  // Opcional: agrega más idiomas si quieres (ej: alemán)
  await prisma.language.upsert({
    where: { code: 'de' },
    update: { name: 'Deutsch' },
    create: {
      code: 'de',
      name: 'Deutsch',
      direction: 'ltr',
    },
  });

  // Opcional: crear un usuario ADMIN de prueba (para poder crear módulos/cursos desde Postman)
  const hashedPassword = await import('bcrypt').then((b) =>
    b.hash('admin123', 10),
  ); // usa bcrypt como en tu auth

  await prisma.user.upsert({
    where: { email: 'admin@codebuddies.com' },
    update: {},
    create: {
      username: 'admin',
      email: 'admin@codebuddies.com',
      password: hashedPassword,
      role: 'ADMIN', // importante: ADMIN
      preferredLanguage: {
        connect: { code: 'es' },
      },
    },
  });

  // Templates de correo con los textos recomendados (los mismos que ofrece
  // /admin/email-templates). update: {} -> nunca pisa lo editado en el admin.
  for (const preset of EMAIL_PRESETS) {
    await prisma.emailTemplate.upsert({
      where: { type_language: { type: preset.type, language: 'es' } },
      update: {},
      create: {
        type: preset.type,
        language: 'es',
        name: preset.name,
        subject: preset.subject,
        body: preset.body,
        variables: preset.variables,
        active: true,
      },
    });
  }

  await seedCodeStudio(prisma);
  await seedLearningGamification(prisma);
  await seedPricingPlans(prisma);
  await seedBattlePass(prisma);
  await seedEffectItems(prisma);

  console.log(
    'Seed completado! Idiomas, usuario ADMIN y templates de email creados.',
  );
}

main()
  .catch((e) => {
    console.error('Error en seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
