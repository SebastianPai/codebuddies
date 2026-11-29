import { EmailTemplateType } from '@prisma/client';

// Textos recomendados para cada correo (en español, el idioma en que salen
// hoy todos). No se aplican solos: en /admin/email-templates el botón
// "Cargar diseño recomendado" los pone en el formulario para revisarlos y
// guardarlos. Usan las piezas de email-brand.ts (mark, button, card, tip).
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

export const EMAIL_PRESETS: EmailPreset[] = [
  {
    type: 'WELCOME',
    name: 'Bienvenida',
    subject: '{{username}}, tu cuenta de CodeBuddies está lista',
    variables: ['username', 'email'],
    body: `<h1>Hola {{username}}, ya puedes <mark>empezar a programar</mark></h1>
<p>Tu cuenta está lista. Cada ejercicio que resuelvas te da XP y monedas, y tu avance queda guardado para seguir desde cualquier dispositivo.</p>
<a class="button" href="${SITE}/courses">Elegir mi primer curso</a>
<div class="card" data-title="Cómo sacarle provecho">
<ul>
<li><strong>Lee la lección</strong> y después resuelve sus ejercicios en el navegador, sin instalar nada.</li>
<li><strong>Gana XP y monedas</strong> con cada ejercicio correcto.</li>
<li><strong>Usa tus monedas</strong> para decorar tu sala y tu avatar en el juego.</li>
</ul>
</div>
<div class="tip" data-title="Un consejo para no dejarlo">
<p>Quince minutos al día rinden más que tres horas un domingo. Tu racha te ayuda a llevar la cuenta.</p>
</div>`,
  },
  {
    type: 'PREMIUM_ACTIVATED',
    name: 'Pro activado',
    subject: '{{username}}, tu suscripción a CodeBuddies Pro está activa',
    variables: ['username', 'email'],
    body: `<h1>Ya tienes <mark>CodeBuddies Pro</mark></h1>
<p>{{username}}, tu suscripción ya está activa. Gracias por apoyar un proyecto hecho por una sola persona en Colombia.</p>
<a class="button" href="${SITE}/courses">Seguir aprendiendo</a>
<div class="card" data-title="Lo que acabas de desbloquear">
<ul>
<li>Todas las lecciones de todos los cursos.</li>
<li>Certificados verificables incluidos.</li>
<li>El pase de temporada premium.</li>
<li>Colores, fondos e iluminación premium para tu sala y tu avatar.</li>
<li>Efectos de nombre e insignia Premium.</li>
</ul>
</div>
<p>Puedes ver o cancelar tu suscripción cuando quieras desde los ajustes de tu cuenta.</p>`,
  },
  {
    type: 'COIN_PURCHASE',
    name: 'Compra de monedas',
    subject: 'Recibiste {{coins}} monedas en CodeBuddies',
    variables: ['username', 'email', 'coins'],
    body: `<h1>Tus <mark>{{coins}} monedas</mark> ya están en tu cuenta</h1>
<p>{{username}}, la compra se completó y las monedas ya aparecen en tu saldo.</p>
<a class="button" href="${SITE}/shop">Ir a la tienda</a>
<div class="tip" data-title="¿Algo no cuadra?">
<p>Si no ves las monedas o no reconoces esta compra, escríbenos desde Contacto con el correo de tu cuenta y lo revisamos.</p>
</div>`,
  },
  {
    type: 'CERTIFICATE_ISSUED',
    name: 'Certificado emitido',
    subject: '{{username}}, tu certificado de CodeBuddies está listo',
    variables: ['username', 'email'],
    body: `<h1>Terminaste el curso. <mark>Felicitaciones.</mark></h1>
<p>{{username}}, tu certificado ya está emitido y tiene una página pública de verificación para que cualquiera pueda comprobarlo.</p>
<a class="button" href="${SITE}/dashboard">Ver mi certificado</a>
<div class="tip" data-title="Muéstralo">
<p>Agrégalo a tu perfil de LinkedIn o a tu CV con el enlace de verificación: así quien lo vea sabe que es real.</p>
</div>`,
  },
  {
    type: 'BIRTHDAY',
    name: 'Cumpleaños',
    subject: 'Feliz cumpleaños, {{username}}: tienes un regalo',
    variables: ['username', 'email', 'coins', 'premiumDays'],
    body: `<h1>Feliz cumpleaños, <mark>{{username}}</mark></h1>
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
    type: 'CHRISTMAS',
    name: 'Navidad',
    subject: 'Feliz Navidad, {{username}}',
    variables: ['username', 'email'],
    body: `<h1>Feliz <mark>Navidad</mark>, {{username}}</h1>
<p>Gracias por aprender a programar en CodeBuddies este año. Cada ejercicio que resolviste cuenta.</p>
<p>Si estos días tienes un rato libre, es buen momento para avanzar una lección sin prisa.</p>
<a class="button" href="${SITE}/courses">Ver los cursos</a>`,
  },
  {
    type: 'NEW_YEAR',
    name: 'Año Nuevo',
    subject: 'Feliz Año Nuevo, {{username}}',
    variables: ['username', 'email'],
    body: `<h1>Este año, <mark>a programar</mark></h1>
<p>Feliz Año Nuevo, {{username}}. Si aprender a programar está en tu lista, empieza con algo pequeño: una lección hoy.</p>
<a class="button" href="${SITE}/courses">Empezar el año con una lección</a>
<div class="tip" data-title="Una meta que sí se cumple">
<p>En vez de "aprender Python", prueba "una lección cada día de semana". Tu racha te lleva la cuenta.</p>
</div>`,
  },
  {
    type: 'HALLOWEEN',
    name: 'Halloween',
    subject: 'Un cupón de Halloween para ti, {{username}}',
    variables: ['username', 'email', 'promoCode'],
    body: `<h1>Halloween en <mark>CodeBuddies</mark></h1>
<p>{{username}}, este año hay un cupón para ti. Cánjealo antes del 31 de octubre.</p>
<div class="card" data-title="Tu cupón">
<p style="margin:0 0 16px;text-align:center;font-family:Consolas,Menlo,monospace;font-size:24px;font-weight:700;letter-spacing:2px;color:#16181d;">{{promoCode}}</p>
</div>
<a class="button" href="${SITE}/rewards">Canjear cupón</a>`,
  },
  {
    type: 'PROMOTION',
    name: 'Promoción',
    subject: '{{username}}, una novedad en CodeBuddies',
    variables: ['username', 'email', 'promoCode'],
    body: `<h1>Escribe aquí <mark>la novedad</mark></h1>
<p>{{username}}, cuenta en una o dos frases qué hay de nuevo y por qué le sirve.</p>
<div class="card" data-title="Qué incluye">
<ul>
<li>Primer beneficio concreto.</li>
<li>Segundo beneficio concreto.</li>
</ul>
</div>
<a class="button" href="${SITE}/pricing">Ver la promoción</a>
<p>Código: <code>{{promoCode}}</code></p>`,
  },
  {
    type: 'NEW_COURSE_AVAILABLE',
    name: 'Curso nuevo',
    subject: 'Nuevo curso en CodeBuddies: escribe aquí el nombre',
    variables: ['username', 'email'],
    body: `<h1>Ya puedes empezar <mark>el curso nuevo</mark></h1>
<p>{{username}}, cuenta en una frase qué vas a poder hacer al terminarlo.</p>
<a class="button" href="${SITE}/courses">Ver el curso</a>
<div class="card" data-title="Lo que vas a aprender">
<ul>
<li>Primer tema del curso.</li>
<li>Segundo tema del curso.</li>
<li>El proyecto final.</li>
</ul>
</div>
<div class="tip" data-title="Puedes leerlo sin cuenta">
<p>Todas las lecciones se pueden leer gratis. Con tu cuenta haces los ejercicios y guardas tu avance.</p>
</div>`,
  },
];
