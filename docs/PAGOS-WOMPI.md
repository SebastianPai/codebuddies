# Pagos con Wompi (Colombia)

Paddle rechazó la cuenta el 2026-11-22 ("Digital Content/Marketplaces"), así
que el cobro de Pro pasa a Wompi, a nombre de una persona natural con RUT.

## Qué se vende

Solo **Pro prepago en pesos** (sin monedas ni boosts al principio):

| Plan | Precio por defecto | Variable para cambiarlo |
|---|---|---|
| 1 mes de Pro | $19.900 COP | `WOMPI_PRO_MONTHLY_COP` |
| 1 año de Pro | $179.900 COP | `WOMPI_PRO_YEARLY_COP` |

No se renueva solo: el alumno paga y recibe 1 mes o 1 año. Si paga otra vez
antes de que se venza, el tiempo nuevo se suma al final. Así no hay tarjetas
guardadas ni cobros automáticos.

## Cómo funciona

1. `/pricing` (con `NEXT_PUBLIC_PAYMENTS_PROVIDER=wompi`) llama a
   `POST /payments/wompi/checkout`. La API guarda un `WompiPayment` PENDING,
   firma el monto con el secreto de integridad y devuelve la URL del Web
   Checkout de Wompi.
2. El alumno paga en Wompi (tarjeta, PSE, Nequi o Botón Bancolombia).
3. Wompi manda el evento `transaction.updated` a
   `POST /webhooks/wompi`. La API verifica el checksum con
   `WOMPI_EVENTS_SECRET`, revisa que el monto y la moneda sean los que fijó y
   crea la fila de `PremiumSubscription` (provider WOMPI, origin PAYMENT).
4. Wompi devuelve al alumno a `/welcome?compra=wompi&id=<transacción>`. Esa
   página llama a `POST /payments/wompi/confirm`, que le pregunta a Wompi por
   la transacción y la procesa igual que el webhook, por si el webhook tarda.
   Pro se da una sola vez aunque lleguen los dos.

Código: `apps/api/src/modules/wompi/`, migración
`20261201000000_wompi_payments`, `apps/web/src/features/pricing/components/WompiPricingClient.tsx`.

## Pasos para activarlo

1. **RUT de persona natural** con una actividad económica (CIIU 8559, "otros
   tipos de educación", o 6201, "desarrollo de software").
2. **Crear la cuenta en comercios.wompi.co** como "Independiente" (con RUT o
   cédula). Lo hace el dueño: pide datos personales y bancarios.
3. En el panel de Wompi, en **Desarrolladores**, copiar las llaves de
   **pruebas** (sandbox) primero:
   - Llave pública `pub_test_...`
   - Llave privada `prv_test_...`
   - Secreto de integridad (`test_integrity_...`)
   - Secreto de eventos (`test_events_...`)
4. En **Desarrolladores > URL de eventos** poner
   `https://codebuddies-api-9c3db487d6f6.herokuapp.com/webhooks/wompi`.
5. Probar en local con las llaves de pruebas (en `apps/api/.env` y
   `NEXT_PUBLIC_PAYMENTS_PROVIDER=wompi` en `apps/web/.env.local`). Wompi
   tiene tarjetas y Nequi de prueba que aprueban o rechazan a propósito.
6. Cuando Wompi apruebe la cuenta, poner en Heroku (las secretas las pega el
   dueño, nunca en el repo):
   - `codebuddies-api`: `WOMPI_PUBLIC_KEY` (`pub_prod_...`),
     `WOMPI_PRIVATE_KEY` (`prv_prod_...`), `WOMPI_INTEGRITY_SECRET`,
     `WOMPI_EVENTS_SECRET`.
   - `codebuddies-web`: `NEXT_PUBLIC_PAYMENTS_PROVIDER=wompi`.
7. Desplegar en orden api, web (las `NEXT_PUBLIC_*` se hornean en el build).
8. Hacer una compra real chica y revisar que llegue Pro y el correo.

En producción, con una llave `pub_test_` la API responde "Los pagos estarán
disponibles muy pronto" (no cobra de mentiras), salvo que se ponga
`WOMPI_ALLOW_TEST_KEYS=true` a propósito.

## Impuestos

Con una persona natural, los impuestos y la facturación los maneja el dueño
(Wompi no es Merchant of Record como Paddle). Antes de vender en serio,
consultar con un contador si hace falta facturación electrónica o cobrar IVA
según lo que se facture en el año.
