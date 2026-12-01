# Imágenes de los correos

Cada correo tiene una portada en `apps/web/public/email/<id>.jpg`
(se carga desde `https://codebuddies.tech/email/<id>.jpg`). Las del modo
Navidad (1 de diciembre al 6 de enero) van en `apps/web/public/email/navidad/<id>.jpg`
y se activan agregando el id a `CHRISTMAS_HERO_IDS` en
`apps/api/src/modules/email/email-brand.ts` (nunca antes de subir la imagen).

## Cómo se hacen

En ChatGPT, con el Buddy de `marketing/identidad/foto-perfil-buddy-vangogh.png`
como referencia, en un solo chat para que Buddy salga igual en todas.

Reglas del pedido:

- 3:2, con Buddy entero (la imagen se usa completa, 1200x800, sin recortar).
- Amarillo y dorado: 5 % de la imagen como máximo (medido por píxeles).
- Buddy blanco frío, antena recta, pintado con la misma pincelada que el fondo.
- Sin texto, letras, números ni símbolos.
- Sin destellos de cuatro puntas ni rayitas de brillo.
- Cada correo usa una etapa distinta de Van Gogh, descrita sin nombrar el cuadro
  (si se nombra la obra, ChatGPT lo rechaza).
- Modo Navidad: muy poco amarillo; usar azul noche, nieve, y rojo y verde apagados.

| id | escena |
|---|---|
| welcome | café de pared coral y toldo turquesa de noche, Buddy invita a sentarse |
| pro | jardín de lirios, corona |
| coins | sembrador de monedas de plata en campo violeta |
| certificate | campo de lavanda y ciprés de día, birrete y diploma |
| birthday | almendro en flor, pastel, gorro ladeado junto a la antena |
| christmas | Buddy en la nieve con gorro |
| newyear | fuegos artificiales reflejados en un río |
| halloween | sendero entre lavanda con luna, capa, farol y calabazas coral |
| promotion | árbol en flor, ticket coral y regalo |
| newcourse | dormitorio de perspectiva inclinada, portátil |
| xmas-welcome | bienvenida a la Navidad: casita nevada (la misma que navidad/welcome) |
| velitas | calle colonial colombiana; Buddy apoya un farol de papel al final de la hilera |
| programmer-day | café nocturno rojo y verde, Buddy celebra frente al monitor |
| password | puente levadizo que baja y Buddy con una llave (correo de contraseña) |
| navidad/* | versiones del modo Navidad de welcome, pro, coins, certificate, birthday, promotion y newcourse |

Desde el 2026-11-30: welcome, pro, coins, certificate, newyear, promotion, newcourse,
password, velitas, birthday, halloween y programmer-day van completas a 1200x800 en JPG progresivo con calidad 84. Las demás siguen a
1200x560 (recortadas); la plantilla acepta ambas medidas.
