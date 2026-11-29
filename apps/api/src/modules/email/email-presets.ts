import { EmailTemplateType } from '@prisma/client';

// Textos recomendados para cada correo (en español, el idioma en que salen
// hoy todos). Se instalan solos al arrancar la API (ver
// EmailService#syncPresets: crea los que faltan y actualiza los que nunca se
// editaron) y en /admin/email-templates se pueden cargar o aplicar todos.
// Usan las piezas de email-brand.ts (hero, mark, steps, button, card, tip,
// coupon). Las portadas viven en apps/web/public/email (ver docs/email-banners).
//
// Reglas de tono: tuteo, frases cortas, solo beneficios reales, CodeBuddies
// es una persona (nunca "el equipo") y nada de emojis.

export interface EmailPreset {
  type: EmailTemplateType;
  name: string;
  subject: string;
  body: string;
  variables: string[];
}

const SITE = 'https://codebuddies.tech';
const hero = (id: string, alt: string) => `<img class="hero" src="${SITE}/email/${id}.jpg" alt="${alt}">`;

// Cupón de las campañas: los datos salen del código promocional vinculado a
// la campaña (ver EmailService#promoVariables).
const COUPON = `<div class="coupon" data-reward="{{promoReward}}" data-expires="{{promoExpires}}" data-url="{{promoUrl}}">{{promoCode}}</div>`;
const PROMO_VARS = ['username', 'email', 'promoCode', 'promoReward', 'promoExpires', 'promoUrl'];

export const EMAIL_PRESETS: EmailPreset[] = [
  {
    type: 'WELCOME',
    name: 'Bienvenida',
    subject: '{{username}}, qué bueno tenerte en CodeBuddies',
    variables: ['username', 'email'],
    body: `${hero('welcome', 'Buddy, el robot de CodeBuddies, te da la bienvenida')}
<h1>Qué bueno tenerte aquí, <mark>{{username}}</mark></h1>
<p>Tu cuenta ya está lista. Así empiezas a programar en menos de cinco minutos:</p>
<ol class="steps">
<li><strong>Elige un curso.</strong> Python, HTML y CSS, JavaScript o crear tu primer videojuego con Buddy.</li>
<li><strong>Lee la lección.</strong> Explicaciones cortas, con ejemplos reales y un video.</li>
<li><strong>Resuelve los ejercicios</strong> en el navegador, sin instalar nada. Cada uno te da XP y monedas.</li>
</ol>
<a class="button" href="${SITE}/courses">Elegir mi primer curso</a>
<div class="tip" data-title="Lo que más ayuda al principio">
<p>Quince minutos al día rinden más que tres horas un domingo. Tu racha te lleva la cuenta.</p>
</div>
<p>Nos vemos en la primera lección.</p>`,
  },
  {
    type: 'PREMIUM_ACTIVATED',
    name: 'Pro activado',
    subject: '{{username}}, tu suscripción a CodeBuddies Pro está activa',
    variables: ['username', 'email'],
    body: `${hero('pro', 'Buddy con una corona: CodeBuddies Pro')}
<h1>Ya tienes <mark>CodeBuddies Pro</mark></h1>
<p>{{username}}, tu suscripción ya está activa. Gracias por apoyar un proyecto hecho por una sola persona en Colombia.</p>
<div class="card" data-title="Lo que acabas de desbloquear">
<ul>
<li>Todas las lecciones de todos los cursos.</li>
<li>Certificados verificables incluidos.</li>
<li>El pase de temporada premium.</li>
<li>Colores, fondos e iluminación premium para tu sala y tu avatar.</li>
<li>Efectos de nombre e insignia Premium.</li>
</ul>
</div>
<a class="button" href="${SITE}/courses">Seguir aprendiendo</a>
<p>Puedes ver o cancelar tu suscripción cuando quieras desde los ajustes de tu cuenta.</p>`,
  },
  {
    type: 'COIN_PURCHASE',
    name: 'Compra de monedas',
    subject: 'Recibiste {{coins}} monedas en CodeBuddies',
    variables: ['username', 'email', 'coins'],
    body: `${hero('coins', 'Buddy rodeado de monedas')}
<h1>Tus <mark>{{coins}} monedas</mark> ya están en tu cuenta</h1>
<p>{{username}}, la compra se completó y las monedas ya aparecen en tu saldo.</p>
<a class="button" href="${SITE}/shop">Ir a la tienda</a>
<div class="tip" data-title="¿Algo no cuadra?">
<p>Si no ves las monedas o no reconoces esta compra, escríbenos desde Contacto con el correo de tu cuenta y lo revisamos.</p>
</div>`,
  },
  {
    type: 'CERTIFICATE_ISSUED',
    name: 'Certificado emitido',
    subject: '{{username}}, tu certificado de {{courseTitle}} está listo',
    variables: ['username', 'email', 'courseTitle', 'certificateUrl'],
    body: `${hero('certificate', 'Buddy junto a un certificado de CodeBuddies')}
<h1>Terminaste <mark>{{courseTitle}}</mark></h1>
<p>{{username}}, felicitaciones. Tu certificado ya está emitido y tiene una página pública de verificación para que cualquiera pueda comprobarlo.</p>
<a class="button" href="{{certificateUrl}}">Ver mi certificado</a>
<div class="tip" data-title="Muéstralo">
<p>Agrégalo a tu perfil de LinkedIn o a tu hoja de vida con el enlace de verificación: así quien lo vea sabe que es real.</p>
</div>`,
  },
  {
    type: 'BIRTHDAY',
    name: 'Cumpleaños',
    subject: 'Feliz cumpleaños, {{username}}: tienes un regalo',
    variables: ['username', 'email', 'coins', 'premiumDays'],
    body: `${hero('birthday', 'Buddy con un pastel de cumpleaños')}
<h1>Feliz cumpleaños, <mark>{{username}}</mark></h1>
<p>Para celebrarlo te dejé un regalo en tu cuenta. Ya está activo, no tienes que hacer nada.</p>
<div class="card" data-title="Tu regalo">
<ul>
<li><strong>{{coins}} monedas</strong> para la tienda.</li>
<li><strong>{{premiumDays}} días de Pro</strong> con todas las lecciones y certificados.</li>
</ul>
</div>
<a class="button" href="${SITE}/dashboard">Abrir mi cuenta</a>
<p>Que tengas un gran día.</p>`,
  },
  {
    type: 'CHRISTMAS_WELCOME',
    name: 'Bienvenida a la Navidad',
    subject: '{{username}}, llegó diciembre a CodeBuddies',
    variables: ['username', 'email'],
    body: `${hero('xmas-welcome', 'Buddy con bufanda invitando a entrar a una casita nevada')}
<h1>Llegó la <mark>Navidad</mark> a CodeBuddies</h1>
<p>{{username}}, Buddy ya se puso la bufanda. Diciembre es buen mes para avanzar sin presión: los días tranquilos rinden más de lo que parece.</p>
<div class="card" data-title="Ideas para este diciembre">
<ul>
<li><strong>Termina el curso que dejaste a medias.</strong> Tu avance te espera donde lo dejaste.</li>
<li><strong>Empieza uno nuevo.</strong> Todas las lecciones se pueden leer gratis.</li>
<li><strong>Cuida tu racha</strong> con un ejercicio al día, aunque sea en vacaciones.</li>
</ul>
</div>
<a class="button" href="${SITE}/dashboard">Volver a mis cursos</a>
<div class="tip" data-title="Si viajas estos días">
<p>Los ejercicios funcionan en el navegador del celular, sin instalar nada.</p>
</div>`,
  },
  {
    type: 'NOCHE_DE_VELITAS',
    name: 'Noche de velitas',
    subject: '{{username}}, feliz noche de velitas',
    variables: ['username', 'email'],
    body: `${hero('velitas', 'Buddy junto a faroles y velitas encendidas en una calle de noche')}
<h1>Feliz noche de <mark>velitas</mark></h1>
<p>{{username}}, esta noche las calles se llenan de velas y faroles. Que la tuya alumbre algo nuevo este diciembre.</p>
<p>Si te queda un rato después de prender las velitas, una lección corta es buen plan para cerrar el día.</p>
<a class="button" href="${SITE}/courses">Ver los cursos</a>`,
  },
  {
    type: 'DIA_PROGRAMADOR',
    name: 'Día del Programador',
    subject: '{{username}}, feliz Día del Programador: tienes un cupón',
    variables: PROMO_VARS,
    body: `${hero('programmer-day', 'Buddy celebrando frente a su computador')}
<h1>Feliz Día del <mark>Programador</mark></h1>
<p>{{username}}, hoy es el día 256 del año. No es casualidad: 256 es 2<sup>8</sup>, la cantidad de valores que caben en un byte. Por eso se celebra hoy a quienes escriben código, y eso te incluye.</p>
${COUPON}
<div class="tip" data-title="Celébralo programando">
<p>Resuelve hoy un ejercicio, aunque sea uno corto. Tu racha y tus monedas lo agradecen.</p>
</div>`,
  },
  {
    type: 'CHRISTMAS',
    name: 'Navidad',
    subject: 'Feliz Navidad, {{username}}',
    variables: ['username', 'email'],
    body: `${hero('christmas', 'Buddy en una noche de Navidad con nieve')}
<h1>Feliz <mark>Navidad</mark>, {{username}}</h1>
<p>Gracias por aprender a programar en CodeBuddies este año. Cada ejercicio que resolviste cuenta.</p>
<p>Si estos días tienes un rato libre, es buen momento para avanzar una lección sin prisa.</p>
<a class="button" href="${SITE}/courses">Ver los cursos</a>`,
  },
  {
    type: 'NEW_YEAR',
    name: 'Año Nuevo',
    subject: 'Feliz Año Nuevo, {{username}}',
    variables: ['username', 'email'],
    body: `${hero('newyear', 'Buddy mirando fuegos artificiales')}
<h1>Este año, <mark>a programar</mark></h1>
<p>Feliz Año Nuevo, {{username}}. Si aprender a programar está en tu lista, empieza con algo pequeño: una lección hoy.</p>
<a class="button" href="${SITE}/courses">Empezar el año con una lección</a>
<div class="tip" data-title="Una meta que sí se cumple">
<p>En vez de "aprender Python", prueba "una lección cada día de semana". Tu racha te lleva la cuenta.</p>
</div>`,
  },
  {
    type: 'HALLOWEEN',
    name: 'Halloween',
    subject: '{{username}}, un cupón de Halloween para ti',
    variables: PROMO_VARS,
    body: `${hero('halloween', 'Buddy en una noche de Halloween con calabazas')}
<h1>Un cupón de <mark>Halloween</mark> para ti</h1>
<p>{{username}}, este año hay un regalo para quienes aprenden en CodeBuddies. Úsalo antes de que venza.</p>
${COUPON}
<p>Al abrir el botón, el código ya queda escrito: solo confirmas el canje.</p>`,
  },
  {
    type: 'PROMOTION',
    name: 'Promoción',
    subject: '{{username}}, tienes un cupón en CodeBuddies',
    variables: PROMO_VARS,
    body: `${hero('promotion', 'Buddy con un cupón de regalo')}
<h1>Un <mark>cupón</mark> para ti</h1>
<p>{{username}}, escribe aquí en una o dos frases qué celebras y por qué le sirve este regalo.</p>
${COUPON}
<p>Al abrir el botón, el código ya queda escrito: solo confirmas el canje.</p>`,
  },
  {
    type: 'NEW_COURSE_AVAILABLE',
    name: 'Curso nuevo',
    subject: 'Nuevo curso en CodeBuddies: escribe aquí el nombre',
    variables: ['username', 'email'],
    body: `${hero('newcourse', 'Buddy frente a una pantalla con código')}
<h1>Ya puedes empezar <mark>el curso nuevo</mark></h1>
<p>{{username}}, cuenta en una frase qué vas a poder hacer al terminarlo.</p>
<div class="card" data-title="Lo que vas a aprender">
<ul>
<li>Primer tema del curso.</li>
<li>Segundo tema del curso.</li>
<li>El proyecto final.</li>
</ul>
</div>
<a class="button" href="${SITE}/courses">Ver el curso</a>
<div class="tip" data-title="Puedes leerlo sin cuenta">
<p>Todas las lecciones se pueden leer gratis. Con tu cuenta haces los ejercicios y guardas tu avance.</p>
</div>`,
  },
];

// Cuerpos con que el seed creó los primeros templates. Si un template sigue
// igual a uno de estos (nadie lo editó en el admin), syncPresets lo
// reemplaza por el diseño nuevo; lo editado a mano no se toca.
export const LEGACY_SEED_BODIES: string[] = [
  `<h1>¡Hola {{username}}!</h1>
        <p>Gracias por registrarte en CodeBuddies. Tu cuenta ({{email}}) ya está lista.</p>
        <p>¡Nos vemos dentro!</p>`,
  `<h1>¡Feliz cumpleaños, {{username}}!</h1>
        <p>Todo el equipo de CodeBuddies te desea un día increíble. ¡Gracias por aprender con nosotros!</p>`,
  `<h1>¡Feliz Navidad, {{username}}!</h1>
        <p>Que esta temporada esté llena de alegría y nuevos aprendizajes. ¡Gracias por ser parte de CodeBuddies!</p>`,
  `<h1>¡Feliz Año Nuevo, {{username}}!</h1>
        <p>Que este año esté lleno de nuevos retos y logros. ¡Sigamos aprendiendo juntos en CodeBuddies!</p>`,
];

// Se compara sin emojis: la base se creó con el seed que todavía los tenía
// y esos templates no se reconocían como originales.
export const normalizeBody = (body: string) =>
  body
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+</g, '<')
    .replace(/>\s+/g, '>')
    .trim();

export const isLegacySeedBody = (body: string) =>
  LEGACY_SEED_BODIES.some((legacy) => normalizeBody(legacy) === normalizeBody(body));
