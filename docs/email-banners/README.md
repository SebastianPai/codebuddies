# Imágenes de los correos

Cada correo tiene una portada de 1200x560 en `apps/web/public/email/<id>.jpg`
(se carga desde `https://codebuddies.tech/email/<id>.jpg`). Las del modo
Navidad (1 de diciembre al 6 de enero) van en `apps/web/public/email/navidad/<id>.jpg`
y se activan agregando el id a `CHRISTMAS_HERO_IDS` en
`apps/api/src/modules/email/email-brand.ts` (nunca antes de subir la imagen).

## Cómo se hacen

En ChatGPT, con el Buddy de `marketing/identidad/foto-perfil-buddy-vangogh.png`
como referencia, en un solo chat para que Buddy salga igual en todas.

Reglas del pedido:

- 3:2, con Buddy entero dentro del 60 % central de la altura, porque se recorta a 2.14:1.
- Antena recta y marco crema.
- Sin texto, letras, números ni símbolos.
- Sin destellos de cuatro puntas ni rayitas de brillo.
- Cada correo usa una etapa distinta de Van Gogh, descrita sin nombrar el cuadro
  (si se nombra la obra, ChatGPT lo rechaza).
- Modo Navidad: muy poco amarillo; usar azul noche, nieve, y rojo y verde apagados.

| id | escena |
|---|---|
| welcome | terraza de café nocturna, Buddy invita a sentarse |
| pro | jardín de lirios, corona |
| coins | sembrador de monedas en campo violeta |
| certificate | trigal y ciprés de día, birrete y diploma |
| birthday | almendro en flor, pastel |
| christmas | Buddy en la nieve con gorro |
| newyear | fuegos artificiales reflejados en un río |
| halloween | camino nocturno con ciprés y calabazas |
| promotion | estampa japonesa con ciruelo y ticket |
| newcourse | dormitorio de perspectiva inclinada, portátil |
| xmas-welcome | bienvenida a la Navidad: casita nevada (la misma que navidad/welcome) |
| velitas | calle colonial colombiana con faroles, estilo puntillista |
| programmer-day | café nocturno rojo y verde, Buddy celebra frente al monitor |
| password | puente levadizo que baja y Buddy con una llave (correo de contraseña) |
| navidad/* | versiones del modo Navidad de welcome, pro, coins, certificate, birthday, promotion y newcourse |

Se recortan centradas a 1200x560 y se guardan en JPG con calidad 86.
