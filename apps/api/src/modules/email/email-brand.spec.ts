import { styleEmailContent, wrapBrandedEmailHtml } from './email-brand';
import { EMAIL_PRESETS } from './email-presets';

describe('email-brand', () => {
  it('convierte el botón en una cápsula y quita el <p> que lo envuelve', () => {
    const html = styleEmailContent('<p><a class="button" href="https://codebuddies.tech/courses">Empezar</a></p>');
    expect(html).toContain('border-radius:999px');
    expect(html).toContain('href="https://codebuddies.tech/courses"');
    expect(html).not.toMatch(/<p[^>]*>\s*<table/);
  });

  it('arma tarjeta y consejo con su título', () => {
    const html = styleEmailContent(
      '<div class="card" data-title="Tu regalo"><p>A</p></div><div class="tip" data-title="Consejo"><p>B</p></div>',
    );
    expect(html).toContain('Tu regalo');
    expect(html).toContain('Consejo');
    expect(html).not.toContain('class="card"');
    expect(html).not.toContain('class="tip"');
  });

  it('respeta el style propio de una etiqueta', () => {
    const html = styleEmailContent('<p style="color:red">x</p><p>y</p>');
    expect(html).toContain('<p style="color:red">x</p>');
    expect(html).toMatch(/<p style="margin:0 0 16px;[^"]*">y<\/p>/);
  });

  it('usa el primer párrafo como texto de vista previa y escapa el asunto', () => {
    const html = wrapBrandedEmailHtml('A <b>', '<h1>Hola</h1><p>Primer <strong>párrafo</strong></p>');
    expect(html).toContain('<title>A &lt;b&gt;</title>');
    expect(html).toContain('Primer párrafo');
  });

  it('solo lleva enlace de baja si se pide', () => {
    expect(wrapBrandedEmailHtml('s', '<p>x</p>')).not.toContain('Darme de baja');
    expect(wrapBrandedEmailHtml('s', '<p>x</p>', { unsubscribeUrl: 'https://x/u' })).toContain('Darme de baja');
  });

  it('los textos recomendados cubren cada tipo una vez y no hablan de "equipo"', () => {
    const types = EMAIL_PRESETS.map((p) => p.type);
    expect(new Set(types).size).toBe(types.length);
    for (const p of EMAIL_PRESETS) {
      expect(`${p.subject} ${p.body}`.toLowerCase()).not.toContain('equipo');
    }
  });
});

describe('email-brand: piezas nuevas', () => {
  it('pone la portada en su propia fila a todo el ancho', () => {
    const html = wrapBrandedEmailHtml('s', '<img class="hero" src="https://codebuddies.tech/email/welcome.jpg" alt="Buddy"><h1>Hola</h1><p>Texto</p>');
    expect(html).toContain('src="https://codebuddies.tech/email/welcome.jpg"');
    expect(html).toContain('alt="Buddy"');
    expect(html).not.toContain('class="hero"');
    // el texto de vista previa no toma el alt de la imagen
    expect(html).toContain('>Texto');
  });

  it('numera los pasos', () => {
    const html = styleEmailContent('<ol class="steps"><li>Uno</li><li>Dos</li><li>Tres</li></ol>');
    expect(html).toContain('>1</div>');
    expect(html).toContain('>3</div>');
    expect(html).not.toContain('<ol');
  });

  it('arma el cupón con premio, vencimiento y botón al canje', () => {
    const html = styleEmailContent(
      '<div class="coupon" data-reward="200 monedas" data-expires="Vence el 31 de octubre" data-url="https://codebuddies.tech/rewards?code=HALLOWEEN">HALLOWEEN</div>',
    );
    expect(html).toContain('HALLOWEEN</div>');
    expect(html).toContain('200 monedas · Vence el 31 de octubre');
    expect(html).toContain('href="https://codebuddies.tech/rewards?code=HALLOWEEN"');
    expect(html).toContain('Canjear cupón');
  });
});

describe('modo Navidad', () => {
  const { isChristmasSeason, seasonalHeroSrc } = jest.requireActual('./email-brand');
  it('va del 1 de diciembre al 6 de enero (hora de Colombia)', () => {
    expect(isChristmasSeason(new Date('2026-11-30T12:00:00-05:00'))).toBe(false);
    expect(isChristmasSeason(new Date('2026-12-01T00:30:00-05:00'))).toBe(true);
    expect(isChristmasSeason(new Date('2027-01-06T23:00:00-05:00'))).toBe(true);
    expect(isChristmasSeason(new Date('2027-01-07T08:00:00-05:00'))).toBe(false);
  });
  it('cambia la portada solo si tiene versión navideña', () => {
    const dec = new Date('2026-12-10T12:00:00-05:00');
    const ids = jest.requireActual('./email-brand').CHRISTMAS_HERO_IDS as string[];
    const expected = ids.includes('welcome')
      ? 'https://codebuddies.tech/email/navidad/welcome.jpg'
      : 'https://codebuddies.tech/email/welcome.jpg';
    expect(seasonalHeroSrc('https://codebuddies.tech/email/welcome.jpg', dec)).toBe(expected);
    expect(seasonalHeroSrc('https://codebuddies.tech/email/halloween.jpg', dec)).toBe('https://codebuddies.tech/email/halloween.jpg');
    expect(seasonalHeroSrc('https://codebuddies.tech/email/welcome.jpg', new Date('2026-06-10T12:00:00-05:00'))).toBe('https://codebuddies.tech/email/welcome.jpg');
  });
});

describe('correo de contraseña', () => {
  const { passwordResetEmail } = jest.requireActual('./password-reset-email');
  it('escapa el nombre, muestra el enlace y la vigencia', () => {
    const { subject, innerHtml } = passwordResetEmail('<b>Ana</b>', 'https://codebuddies.tech/reset-password?token=abc', 60);
    expect(subject).toContain('contraseña');
    expect(innerHtml).toContain('&lt;b&gt;Ana&lt;/b&gt;');
    expect(innerHtml).toContain('href="https://codebuddies.tech/reset-password?token=abc"');
    expect(innerHtml).toContain('1 hora');
    const html = wrapBrandedEmailHtml(subject, innerHtml);
    expect(html).toContain('Elegir contraseña nueva');
    expect(html).toContain('src="https://codebuddies.tech/email/password.jpg"');
    expect(html).not.toContain('Darme de baja');
  });
});
