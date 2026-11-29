import { EMAIL_PRESETS, isLegacySeedBody } from './email-presets';

describe('isLegacySeedBody', () => {
  it('reconoce el seed original con emoji y con otra sangría', () => {
    expect(
      isLegacySeedBody(`
        <h1>¡Hola {{username}}!</h1>
        <p>Gracias por registrarte en CodeBuddies. Tu cuenta ({{email}}) ya está lista.</p>
        <p>¡Nos vemos dentro! \u{1F680}</p>
      `),
    ).toBe(true);
  });

  it('no toca lo editado a mano ni los diseños nuevos', () => {
    expect(isLegacySeedBody('<h1>¡Hola {{username}}!</h1><p>Texto mío</p>')).toBe(false);
    for (const preset of EMAIL_PRESETS) expect(isLegacySeedBody(preset.body)).toBe(false);
  });
});
