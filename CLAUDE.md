# CodeBuddies — reglas para cualquier sesión (personas o IA)

## ⚠️ DEPLOY A HEROKU: LEER ANTES DE HACER `git push` A HEROKU

Producción (las 3 apps de Heroku: `codebuddies-api`, `codebuddies-web` y
`codebuddies-game`) **NO corre `main`**. `main` está más de 80 commits atrás
y le faltan muchas migraciones de base de datos. Si se despliega `main`, o
cualquier rama vieja, se **borra trabajo de producción** y el código queda
desfasado de la base de datos.

### Regla obligatoria antes de desplegar

1. Ver qué commit corre producción:
   `heroku releases -n 1 --app codebuddies-api` (el texto `Deploy <sha>`).
2. Comprobar que ese commit esté DENTRO de lo que vas a subir:
   `git merge-base --is-ancestor <sha-de-produccion> <tu-rama>`
   Si el comando falla (exit code ≠ 0), **NO despliegues**: tu rama borraría
   commits de producción. Primero hay que integrarla sobre producción
   (rebase o cherry-pick) y resolver los conflictos.
3. Desplegar en orden: api → web → game (la API aplica las migraciones en la
   release phase y las otras dos dependen de ella).

### Ramas peligrosas (NO desplegar ni fusionar tal cual)

Estado al 2026-11-29: game corre `6692a7d`, api y web `92960b6` (los commits posteriores a game solo tocan las otras apps); ninguna rama que no contenga `92960b6` se puede desplegar. `92960b6` (29 nov) suma: recuperar contraseña (`e9815ba`: "¿Olvidaste tu contraseña?" en el login, /forgot-password y /reset-password, enlace de 1 hora y un solo uso, firmado con JWT_SECRET + hash actual, sin migración), Día del Programador con cupón (migración 20261129180000_email_dia_programador), portadas de Navidad, velitas y del correo de contraseña. `2cbed9c` (29 nov) es la fusión de la rama base con `deploy/emails-navidad` (`0d0f8cb`, que otra sesión subió aparte): ninguna rama que no contenga `2cbed9c` se puede desplegar. Trae: correos (cupones en campañas, campañas programadas, correo de certificado, modo Navidad, bienvenida a la Navidad y noche de velitas; migraciones 20261129120000_email_campaign_promo_code y 20261129160000_email_christmas_welcome); sin cuenta se practican las 3 primeras lecciones de cada curso (PremiumAccessService.GUEST_OPEN_LESSONS) y lo resuelto sin cuenta se anota en el navegador y pasa a la cuenta al entrar (features/academy/guest-progress.ts + GuestProgressSync); ya no hay que bajar hasta el final de la teoría; ejercicio en celular con la misión arriba, teclas print() "" () : = y líneas partidas; quiz Salir/Repaso/Elige una; aviso de cookies compacto; registro sin repetir contraseña y código de invitación detrás de un enlace; AdSense en lazyOnload; en /r/N Python se baja con la primera interacción. `e4b9748` (29 nov): retos de Python en /r/1 a /r/6 (código ya escrito, se corre con la consola de Python, después se elige la respuesta y se ve la explicación con el paso a la lección 1; imagen de vista previa por reto en public/retos/og-N.png; datos en src/features/retos/retos.ts) y el ejercicio ya no repite "Correcto" (la consola solo muestra la salida, el pie no lo repite cuando sale el aviso del visitante, en celular el aviso se lleva a la vista y Siguiente queda habilitado para el visitante). `81c268c` (29 nov): diseño nuevo de todos los correos (email-brand.ts), textos recomendados por tipo (email-presets.ts) y vista previa en vivo en /admin/email-templates. `7752141` (29 nov): las cuentas de administrador ya no salen en los rankings. `745166f` (29 nov): la teoría de todas las lecciones se lee sin cuenta (ejercicios, XP y avance siguen con candado de progresión), sitemap con todas las lecciones, login/registro/premium/paths vacío con noindex, y medidor de registros por origen en /admin (para la aprobación de AdSense). `bb7f653` (28 nov): el navbar ya no se desborda con sesión iniciada (cápsula de stats desde 1700 px, logo sin texto entre lg y xl). `3e2df94` (28 nov): parallax de la portada pixel a pixel (capas re-pixeladas a 480x192 en docs/parallax, ya subidas y activas en /admin/theme-assets con foco Y 100; escala entera de píxeles físicos). `892b94b` (27 nov): la consola de Python ya no se corta en celular al resolver (escenario con alto mínimo de 300 px). El juego ya no muestra "98 conectados" ni una barra de XP inventada, sin "Torneos" en el menú y con el vestidor traducido. Todo en la rama `feat/curso-fullstack` (sale de `feat/curso-python`). Lo desplegado suma a lo de antes: guardar misiones/logros en /admin/gamification ya no falla con 400 (DTOs con class-validator), panel con el nivel bien calculado, /shop y /welcome solo confirman compras al volver de Paddle (?compra=ok), notificaciones traducidas, admin en español, referidos sin lima neón, chat con estado vacío, tuteo también en la API; portada estilo red.org sin look de IA, vista previa en el navbar, catálogo/curso/lección/login/registro/footer rediseñados, tuteo en todo el sitio, tema claro con la marca amarilla, beneficios de Pro reales y portadas de los cursos Full Stack. Trae además: ads.txt de AdSense; el Marketplace renombrado a "Taller de la comunidad" en /taller (Paddle rechazó el dominio por "marketplace"; se apeló) y Términos sin excepción de valor monetario; pagos arreglados (textos de /pricing en español, certificado con checkout emergente, y la API en producción NO crea cobros mientras PADDLE_ENVIRONMENT no sea `production`: la web muestra "Los pagos estarán disponibles muy pronto"; el catálogo live de Paddle ya existe, ver docs/PAGOS-PRODUCCION.md); portada nueva y CodeStudio fases 1-3; rutas cortas de TikTok (/robot, /errores, /web, /monedas, /empezar, /js, /historia, /tiktok) con UTM; origen del registro en `User.signupSource` (migración 20261108120000_user_signup_source); el registro vuelve al ejercicio con ?redirect=; aviso "Crear cuenta gratis" visible en celular; logo y theme-assets por el optimizador de imágenes; pestañas Instrucciones/Código/Resultado en el ejercicio en celular; el JavaScript de los alumnos (ejercicios JS, Buddy y nave) corre en un proceso aislado sin variables de entorno, con permisos de Node y sin generación de código (antes con node:vm se podían leer las claves de producción); lenguaje de ejercicio `web` (HTML+CSS+JS verificado con DOM real en el servidor y en el navegador); pruebas JS async con `// @pruebas`; consola de JavaScript en la vista previa; preguntas de quiz con código; navbar más simple; ícono de XP configurable en toda la web; medidores de R2 en /admin; módulos dentro del curso (campo `section` en LessonTranslation, migración 20261108000000_lesson_section); aviso cuando un curso no está en el idioma del alumno; arnés JS sin "override mistake" (errores propios con this.name); localStorage en memoria en los iframes del navegador; form.reset() en el DOM del servidor. Es la rama base para todo trabajo nuevo. Lo que sigue en
la tabla vale para cualquier rama que NO contenga `81c268c`:

| Rama | Por qué es peligrosa |
|---|---|
| `main` | Está más de 90 commits atrás de producción. |
| `feat/curso-python` | Le falta el proceso aislado de JavaScript (arreglo de seguridad) y el lenguaje `web`, ya en producción. |
| `feat/premium-colors-parallax` | Le falta el curso de Python (motor de Python en la API y en la web) que ya está en producción. |
| `feat/codestudio-v2` y `deploy/icons-on-codestudio-v2` | Les faltan los commits de colores y parallax que ya están en producción (y sus migraciones). |
| `feat/academy-content-prefill` | "Snapshot antes de formatear el equipo" sobre una base vieja: desplegarla revierte muchos commits. Ya se revisó (2026-10-20): no trae trabajo que falte en producción, solo 2 scripts `scratch-*.mjs`. Se puede archivar. |
| `feat/admin-configurable-icons` | Reemplazada por `deploy/icons-on-codestudio-v2`. Se basa en `main`, así que también está atrás. |
| `backup/game-zz-pc-previews` | Páginas de prueba (`zz-pc`). No desplegar. |
| `release/*`, `feat/*` y `dependabot/*` viejas | Todas están atrás de producción. |


Cuando una rama se despliega, actualizá esta tabla y la línea de "Estado".
