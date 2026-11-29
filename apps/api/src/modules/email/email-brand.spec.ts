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
