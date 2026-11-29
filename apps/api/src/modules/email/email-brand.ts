// Shell HTML de marca para todos los correos salientes. Los templates de
// /admin/email-templates solo escriben el contenido interno con HTML simple
// (h1, p, ul, a...); este archivo le pone el diseño una sola vez:
//
// - Encabezado blanco con el logo, fondo gris claro y pie con ayuda.
// - Estilos en línea para h1/h2/h3/p/ul/li/a/hr/strong (los clientes de
//   correo ignoran casi todo el CSS externo).
// - Piezas opcionales que el template puede usar:
//     <h1>Tu cuenta está <mark>lista</mark></h1>   -> palabra resaltada
//     <a class="button" href="...">Empezar</a>      -> botón en cápsula
//     <div class="card" data-title="Título">...</div> -> tarjeta con cabecera
//     <div class="tip" data-title="Consejo">...</div> -> bloque de consejo
//     <img class="hero" src="..." alt="...">          -> imagen de portada a todo
//                                                   el ancho (va primero)
//     <ol class="steps"><li><strong>Paso</strong> texto</li></ol> -> pasos
//                                                   numerados
//     <div class="coupon" data-reward="..." data-expires="..." data-url="...">
//       CODIGO</div>                                -> cupón tipo ticket
//   (card, tip y coupon no pueden llevar otro <div> adentro).
//
// Tablas + estilos inline a propósito: es lo único que se ve igual en Gmail,
// Outlook y Apple Mail. Nada de emojis: la marca usa íconos, y en correo
// tampoco se puede usar SVG de forma confiable.

const SITE = 'https://codebuddies.tech';
const LOGO_URL = `${SITE}/icon.png`;

const C = {
  canvas: '#f1f3f4',
  surface: '#ffffff',
  line: '#e3e5e8',
  ink: '#16181d',
  body: '#3c4043',
  muted: '#6b7280',
  brand: '#facc15',
  brandSoft: '#fef9c3',
  brandTint: '#fefce8',
  mark: '#fde68a',
  link: '#1d4ed8',
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const TAG_STYLES: Record<string, string> = {
  h1: `margin:0 0 16px;font-family:${FONT};font-size:34px;line-height:1.15;font-weight:800;letter-spacing:-0.5px;color:${C.ink};`,
  h2: `margin:32px 0 12px;font-family:${FONT};font-size:22px;line-height:1.3;font-weight:700;color:${C.ink};`,
  h3: `margin:24px 0 8px;font-family:${FONT};font-size:17px;line-height:1.4;font-weight:700;color:${C.ink};`,
  p: `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.65;color:${C.body};`,
  ul: `margin:0 0 16px;padding:0 0 0 22px;font-family:${FONT};font-size:16px;line-height:1.65;color:${C.body};`,
  ol: `margin:0 0 16px;padding:0 0 0 22px;font-family:${FONT};font-size:16px;line-height:1.65;color:${C.body};`,
  li: 'margin:0 0 6px;',
  strong: `font-weight:700;color:${C.ink};`,
  hr: `border:0;border-top:1px solid ${C.line};margin:28px 0;`,
  mark: `background-color:${C.mark};color:${C.ink};padding:0 6px;border-radius:4px;`,
  code: `font-family:Consolas,Menlo,monospace;font-size:14px;background-color:${C.canvas};color:${C.ink};padding:2px 6px;border-radius:4px;`,
  a: `color:${C.link};text-decoration:underline;`,
};

// Modo Navidad: del 1 de diciembre al 6 de enero (hora de Colombia) la
// portada de cada correo que tiene versión navideña sale de
// /email/navidad/<id>.jpg. Navidad y Año Nuevo ya son de temporada.
// Agregar aquí cada id SOLO cuando su imagen exista en
// apps/web/public/email/navidad/<id>.jpg (si no, la portada saldría rota).
export const CHRISTMAS_HERO_IDS: string[] = ['welcome', 'pro', 'coins', 'certificate', 'birthday', 'promotion', 'newcourse'];

export function isChristmasSeason(now = new Date()): boolean {
  const [month, day] = now
    .toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
    .split('-')
    .slice(1)
    .map(Number);
  return month === 12 || (month === 1 && day <= 6);
}

export function seasonalHeroSrc(src: string, now = new Date()): string {
  if (!isChristmasSeason(now)) return src;
  const match = /^(https:\/\/codebuddies\.tech\/email\/)([a-z]+)\.jpg$/.exec(src);
  if (!match || !CHRISTMAS_HERO_IDS.includes(match[2])) return src;
  return `${match[1]}navidad/${match[2]}.jpg`;
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const attr = (attrs: string, name: string) =>
  new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i').exec(attrs)?.[1] ??
  new RegExp(`${name}\\s*=\\s*'([^']*)'`, 'i').exec(attrs)?.[1];

const hasClass = (attrs: string, name: string) =>
  (attr(attrs, 'class') ?? '').split(/\s+/).includes(name);

// Agrega el estilo de la marca a cada etiqueta que no traiga uno propio (si
// el template ya puso style="...", se respeta).
function styleTags(html: string): string {
  return html.replace(/<(h1|h2|h3|p|ul|ol|li|strong|hr|mark|code|a)(\s[^>]*)?(\/?)>/gi, (whole, tag: string, attrs = '', selfClose) => {
    if (/\sstyle\s*=/.test(attrs)) return whole;
    const style = TAG_STYLES[tag.toLowerCase()];
    return `<${tag}${attrs} style="${style}"${selfClose}>`;
  });
}

function buttonHtml(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">
  <tr>
    <td style="background-color:${C.brand};border-radius:999px;">
      <a href="${href}" style="display:inline-block;padding:14px 30px;font-family:${FONT};font-size:15px;font-weight:700;line-height:1;color:${C.ink};text-decoration:none;border-radius:999px;">${label}</a>
    </td>
  </tr>
</table>`;
}

function cardHtml(title: string | undefined, inner: string): string {
  const head = title
    ? `<tr><td style="background-color:${C.brandSoft};padding:22px 28px;text-align:center;font-family:${FONT};font-size:20px;font-weight:700;color:${C.ink};">${title}</td></tr>`
    : '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;border:1px solid ${C.line};border-radius:16px;border-collapse:separate;overflow:hidden;">
  ${head}
  <tr><td style="background-color:${C.surface};padding:24px 28px 8px;">${inner}</td></tr>
</table>`;
}

function tipHtml(title: string | undefined, inner: string): string {
  const head = title
    ? `<p style="margin:0 0 8px;font-family:${FONT};font-size:17px;line-height:1.4;font-weight:700;color:${C.ink};">${title}</p>`
    : '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">
  <tr>
    <td width="4" style="background-color:${C.brand};border-radius:4px;"></td>
    <td style="background-color:${C.brandTint};padding:20px 24px 6px;border-radius:0 12px 12px 0;">${head}${inner}</td>
  </tr>
</table>`;
}

function stepsHtml(inner: string): string {
  const items = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => m[1].trim());
  const rows = items
    .map(
      (item, i) => `<tr>
    <td width="44" valign="top" style="padding:0 0 18px;">
      <div style="width:32px;height:32px;line-height:32px;border-radius:999px;background-color:${C.brand};text-align:center;font-family:${FONT};font-size:15px;font-weight:800;color:${C.ink};">${i + 1}</div>
    </td>
    <td valign="top" style="padding:4px 0 18px;font-family:${FONT};font-size:16px;line-height:1.55;color:${C.body};">${item}</td>
  </tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 16px;">${rows}</table>`;
}

function couponHtml(attrs: string, code: string): string {
  const reward = attr(attrs, 'data-reward');
  const expires = attr(attrs, 'data-expires');
  const url = attr(attrs, 'data-url');
  const label = attr(attrs, 'data-label') ?? 'Tu cupón';
  const details = [reward, expires].filter(Boolean).join(' · ');
  const button = url ? buttonHtml(url, attr(attrs, 'data-button') ?? 'Canjear cupón') : '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 8px;border-collapse:separate;">
  <tr>
    <td width="120" style="background-color:${C.brand};border-radius:16px 0 0 16px;padding:20px 12px;text-align:center;border-right:2px dashed ${C.ink};">
      <span style="font-family:${FONT};font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:${C.ink};">${label}</span>
    </td>
    <td style="background-color:${C.brandTint};border:1px solid ${C.line};border-left:0;border-radius:0 16px 16px 0;padding:20px 24px;">
      <div style="font-family:Consolas,Menlo,monospace;font-size:26px;font-weight:700;letter-spacing:3px;color:${C.ink};">${code.trim()}</div>
      ${details ? `<div style="margin-top:6px;font-family:${FONT};font-size:14px;line-height:1.5;color:${C.muted};">${details}</div>` : ''}
    </td>
  </tr>
</table>
<div style="height:16px;line-height:16px;">&nbsp;</div>
${button}`;
}

// Convierte las piezas opcionales (botón, tarjeta, consejo) y aplica los
// estilos. Exportada para la vista previa del admin y los tests.
export function styleEmailContent(innerHtml: string): string {
  let html = innerHtml;

  html = html.replace(/<div(\s[^>]*)>([\s\S]*?)<\/div>/gi, (whole, attrs: string, inner: string) => {
    if (hasClass(attrs, 'card')) return cardHtml(attr(attrs, 'data-title'), inner);
    if (hasClass(attrs, 'tip')) return tipHtml(attr(attrs, 'data-title'), inner);
    if (hasClass(attrs, 'coupon')) return couponHtml(attrs, inner.replace(/<[^>]+>/g, ''));
    return whole;
  });

  html = html.replace(/<ol(\s[^>]*)>([\s\S]*?)<\/ol>/gi, (whole, attrs: string, inner: string) =>
    hasClass(attrs, 'steps') ? stepsHtml(inner) : whole,
  );

  html = styleTags(html);

  // El botón va después de styleTags para que su <a> no reciba el estilo de
  // enlace común. Un <p> que solo envuelve al botón se quita (si no, deja
  // margen de más).
  html = html.replace(
    /(?:<p[^>]*>\s*)?<a(\s[^>]*)>([\s\S]*?)<\/a>(?:\s*<\/p>)?/gi,
    (whole, attrs: string, label: string) => {
      if (!hasClass(attrs, 'button') && !hasClass(attrs, 'btn')) return whole;
      const href = attr(attrs, 'href') ?? SITE;
      return buttonHtml(href, label.trim());
    },
  );

  return html;
}

// Texto que Gmail muestra junto al asunto en la bandeja: el primer párrafo,
// sin etiquetas.
function preheaderFrom(innerHtml: string): string {
  const firstP = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(innerHtml)?.[1] ?? '';
  return firstP.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);
}

export function wrapBrandedEmailHtml(
  subject: string,
  innerHtml: string,
  options: { unsubscribeUrl?: string } = {},
): string {
  // Imagen de portada: si el contenido empieza con <img class="hero">, va
  // en su propia fila a todo el ancho, entre el encabezado y el texto.
  let body = innerHtml.trim();
  let hero = '';
  const heroMatch = /^<img(\s[^>]*)\/?>/i.exec(body);
  if (heroMatch && hasClass(heroMatch[1], 'hero')) {
    const src = seasonalHeroSrc(attr(heroMatch[1], 'src') ?? '');
    const alt = attr(heroMatch[1], 'alt') ?? '';
    hero = `<tr><td style="padding:0;line-height:0;font-size:0;"><img src="${src}" alt="${alt}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></td></tr>`;
    body = body.slice(heroMatch[0].length);
  }
  const content = styleEmailContent(body);
  const preheader = escapeHtml(preheaderFrom(body));
  const year = new Date().getFullYear();
  const small = `font-family:${FONT};font-size:13px;line-height:1.6;color:${C.muted};`;
  const footLink = `font-family:${FONT};font-size:13px;font-weight:700;color:${C.ink};text-decoration:none;`;

  // Solo los correos de marketing llevan el enlace de baja.
  const unsubscribe = options.unsubscribeUrl
    ? `<p style="${small}margin:12px 0 0;"><a href="${options.unsubscribeUrl}" style="color:${C.muted};text-decoration:underline;">Darme de baja de estos correos</a></p>`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
<style>
  @media only screen and (max-width: 620px) {
    .cb-pad { padding-left: 24px !important; padding-right: 24px !important; }
    .cb-hero { padding-top: 32px !important; }
    .cb-hero h1 { font-size: 28px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${C.canvas};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${preheader}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${C.canvas};">
  <tr>
    <td align="center" style="padding:24px 12px 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:${C.surface};">
        <tr>
          <td class="cb-pad" style="padding:20px 40px;border-bottom:1px solid ${C.line};">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="vertical-align:middle;">
                  <a href="${SITE}" style="text-decoration:none;">
                    <img src="${LOGO_URL}" width="30" height="30" alt="" style="display:inline-block;vertical-align:middle;border-radius:7px;border:0;">
                    <span style="display:inline-block;vertical-align:middle;margin-left:10px;font-family:${FONT};font-size:19px;font-weight:800;letter-spacing:-0.3px;color:${C.ink};">CodeBuddies</span>
                  </a>
                </td>
                <td align="right" style="vertical-align:middle;${small}">
                  <a href="${SITE}/courses" style="color:${C.muted};text-decoration:none;">Cursos</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        ${hero}
        <tr>
          <td class="cb-pad cb-hero" style="padding:${hero ? '36px' : '44px'} 48px 24px;">
            ${content}
          </td>
        </tr>
        <tr>
          <td class="cb-pad" style="background-color:${C.canvas};padding:28px 48px 8px;border-top:1px solid ${C.line};">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="${small}padding-bottom:6px;">
                  <span style="font-weight:700;color:${C.ink};">¿Necesitas ayuda?</span>
                </td>
              </tr>
              <tr>
                <td style="${small}padding-bottom:20px;">
                  Escríbenos desde
                  <a href="${SITE}/contact" style="${footLink}">Contacto</a>.
                  Tus cursos te esperan en
                  <a href="${SITE}/dashboard" style="${footLink}">tu panel</a>.
                </td>
              </tr>
              <tr>
                <td style="border-top:1px solid ${C.line};padding:20px 0 24px;">
                  <table role="presentation" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="vertical-align:middle;padding-right:16px;border-right:1px solid ${C.line};">
                        <span style="font-family:${FONT};font-size:17px;font-weight:800;color:${C.muted};">CodeBuddies</span>
                      </td>
                      <td style="vertical-align:middle;padding-left:16px;${small}">
                        Cursos de programación con ejercicios en el navegador.<br>
                        Hecho en Colombia · © ${year}
                      </td>
                    </tr>
                  </table>
                  ${unsubscribe}
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}
