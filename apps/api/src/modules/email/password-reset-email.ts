// Diseño del correo "olvidé mi contraseña". Texto fijo en el código (no
// plantilla editable): si alguien borra o rompe una plantilla en el admin,
// nadie podría recuperar su cuenta. Sin imagen de portada a propósito: un
// correo de seguridad debe verse sobrio y cargar aunque el cliente bloquee
// imágenes. Se envuelve con wrapBrandedEmailHtml como los demás.

const escapeText = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function passwordResetEmail(username: string, resetUrl: string, expiresInMinutes = 60) {
  const name = escapeText(username);
  const url = escapeText(resetUrl);
  const expires = expiresInMinutes >= 60 && expiresInMinutes % 60 === 0
    ? `${expiresInMinutes / 60} ${expiresInMinutes === 60 ? 'hora' : 'horas'}`
    : `${expiresInMinutes} minutos`;

  const subject = 'Elige una contraseña nueva para CodeBuddies';
  // La portada es decorativa: si el cliente bloquea imágenes, el correo se
  // entiende igual (botón y enlace de respaldo van en texto).
  const innerHtml = `<img class="hero" src="https://codebuddies.tech/email/password.jpg" alt="Buddy con una llave junto a un puente que baja para dejarlo pasar">
<h1>Elige una <mark>contraseña nueva</mark></h1>
<p>Hola ${name}, alguien pidió cambiar la contraseña de tu cuenta. Si fuiste tú, toca el botón y elige una nueva.</p>
<a class="button" href="${url}">Elegir contraseña nueva</a>
<div class="card" data-title="Antes de seguir">
<ul>
<li>El enlace vence en <strong>${expires}</strong> y sirve <strong>una sola vez</strong>.</li>
<li>Tu avance, tus monedas, tu racha y tus certificados siguen igual.</li>
<li>Al cambiarla, entras con la contraseña nueva en todos tus dispositivos.</li>
</ul>
</div>
<div class="tip" data-title="¿No fuiste tú?">
<p>Ignora este correo: tu contraseña no cambia mientras nadie use el enlace. CodeBuddies nunca te pide tu contraseña por correo.</p>
</div>
<p style="margin:24px 0 6px;font-size:13px;line-height:1.5;color:#6b7280;">Si el botón no funciona, copia y pega este enlace en el navegador:</p>
<p style="margin:0 0 8px;font-family:Consolas,Menlo,monospace;font-size:12px;line-height:1.5;color:#16181d;word-break:break-all;">${url}</p>`;

  return { subject, innerHtml };
}
