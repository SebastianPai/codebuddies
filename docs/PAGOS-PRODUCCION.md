# Pagos en producción (Paddle live)

Estado al 2026-11-23: producción sigue con Paddle en **sandbox**, y por eso la
API rechaza crear cobros (`PaddleClientService.createTransaction`) y /pricing
muestra "Los pagos estarán disponibles muy pronto". Así nadie puede pagar con
una tarjeta de prueba y llevarse Premium o monedas reales.

## Ya hecho en la cuenta live de Paddle

- Dominio `codebuddies.tech` enviado a aprobación (Settings > Website approval).
- Webhook `https://codebuddies-api-9c3db487d6f6.herokuapp.com/webhooks/paddle`:
  uso "Platform, Simulation", todos los eventos. No recrearlo: cambiaría el
  secreto de firma.
- Catálogo (los IDs no son secretos):

| Variable | Dónde | ID live |
|---|---|---|
| `PADDLE_PREMIUM_MONTHLY_PRICE_ID` | api | `pri_01m836eaatmysxxd5e6nqfv7jp` ($9.99/mes, 7 días gratis) |
| `PADDLE_PREMIUM_YEARLY_PRICE_ID` | api | `pri_01m836fqhtvpv0skvzxab4q0gm` ($89.99/año, 7 días gratis) |
| `NEXT_PUBLIC_PADDLE_PRO_MONTHLY_PRICE_ID` | web | `pri_01m836eaatmysxxd5e6nqfv7jp` |
| `NEXT_PUBLIC_PADDLE_PRO_YEARLY_PRICE_ID` | web | `pri_01m836fqhtvpv0skvzxab4q0gm` |
| `PADDLE_CERTIFICATE_PRODUCT_ID` | api | `pro_01m836hns3bfebfhvsxskc9zxx` |
| `NEXT_PUBLIC_PADDLE_CERTIFICATE_PRICE_ID` | web | `pri_01m836jr91gd0apq86snh6p2cm` ($4.99) |
| `PADDLE_COIN_PRICE_ID_500` / `NEXT_PUBLIC_PADDLE_COIN_PRICE_ID_500` | api y web | `pri_01m836nfvbdvz7ryvvhnkywe7q` ($2.99) |
| `PADDLE_COIN_PRICE_ID_1100` / `NEXT_PUBLIC_PADDLE_COIN_PRICE_ID_1100` | api y web | `pri_01m836pfr9nw0j4pkbxp4fqs68` ($5.49) |
| `PADDLE_COIN_PRICE_ID_3400` / `NEXT_PUBLIC_PADDLE_COIN_PRICE_ID_3400` | api y web | `pri_01m836q9sbwwdh8xgkqrvy602m` ($13.99) |
| `PADDLE_COIN_PRICE_ID_6000` / `NEXT_PUBLIC_PADDLE_COIN_PRICE_ID_6000` | api y web | `pri_01m836qr51g1evrf5n1tjpqyka` ($19.99) |
| `PADDLE_BOOST_PRODUCT_ID` | api | `pro_01m836s20j8276nhkxf0ccr18m` |

## Falta (en este orden)

1. **Verificar la cuenta** en Paddle (Get started > 02 Verify your account).
   Lo hace el dueño: pide datos personales y del negocio.
2. Esperar a que `codebuddies.tech` pase a **Approved** y poner el
   **Default payment link** en Checkout > Checkout settings:
   `https://codebuddies.tech/pricing`. Sin él Paddle no deja crear
   transacciones.
3. Crear en Paddle live (Developer tools > Authentication) una **API key** y un
   **client-side token** (`live_...`).
4. Poner las claves en Heroku (las secretas las pega el dueño, nunca en el repo):
   - `codebuddies-api`: `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` (el "Secret
     key" del webhook live de arriba), `PADDLE_ENVIRONMENT=production` y los
     IDs de la tabla.
   - `codebuddies-web`: `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`,
     `NEXT_PUBLIC_PADDLE_ENVIRONMENT=production` y los IDs de la tabla.
5. Volver a desplegar **web** (las `NEXT_PUBLIC_*` se hornean en el build).
   La API toma las variables al reiniciar.
6. Hacer una compra real chica (paquete de $2.99) y revisar que lleguen las
   monedas. Después reembolsarla desde Paddle si se quiere.
