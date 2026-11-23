# Enciende los cobros reales de Paddle en produccion.
# Correrlo SOLO cuando Paddle ya verifico la cuenta, aprobo codebuddies.tech
# y el "Default payment link" esta puesto (ver docs/PAGOS-PRODUCCION.md).
# Las claves se piden ocultas y van directo a Heroku: no quedan en el repo
# ni en la pantalla.

function Read-Secreto([string]$texto) {
  $seguro = Read-Host -Prompt $texto -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seguro)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringAuto($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

$apiKey = Read-Secreto "API key live de Paddle (empieza con pdl_live_apikey_)"
$token = Read-Secreto "Client-side token live (empieza con live_)"
$webhook = Read-Secreto "Secret key del webhook live (empieza con pdl_ntfset_)"

if (-not $apiKey -or -not $token.StartsWith("live_") -or -not $webhook.StartsWith("pdl_ntfset_")) {
  Write-Host "Alguna clave esta vacia o no tiene el formato esperado. No se cambio nada." -ForegroundColor Red
  exit 1
}

$monthly = "pri_01m836eaatmysxxd5e6nqfv7jp"
$yearly = "pri_01m836fqhtvpv0skvzxab4q0gm"
$certPrice = "pri_01m836jr91gd0apq86snh6p2cm"
$c500 = "pri_01m836nfvbdvz7ryvvhnkywe7q"
$c1100 = "pri_01m836pfr9nw0j4pkbxp4fqs68"
$c3400 = "pri_01m836q9sbwwdh8xgkqrvy602m"
$c6000 = "pri_01m836qr51g1evrf5n1tjpqyka"

Write-Host "Configurando codebuddies-api..."
heroku config:set --app codebuddies-api `
  "PADDLE_API_KEY=$apiKey" `
  "PADDLE_WEBHOOK_SECRET=$webhook" `
  "PADDLE_ENVIRONMENT=production" `
  "PADDLE_PREMIUM_MONTHLY_PRICE_ID=$monthly" `
  "PADDLE_PREMIUM_YEARLY_PRICE_ID=$yearly" `
  "PADDLE_CERTIFICATE_PRODUCT_ID=pro_01m836hns3bfebfhvsxskc9zxx" `
  "PADDLE_BOOST_PRODUCT_ID=pro_01m836s20j8276nhkxf0ccr18m" `
  "PADDLE_COIN_PRICE_ID_500=$c500" `
  "PADDLE_COIN_PRICE_ID_1100=$c1100" `
  "PADDLE_COIN_PRICE_ID_3400=$c3400" `
  "PADDLE_COIN_PRICE_ID_6000=$c6000" | Out-Null
if (-not $?) { Write-Host "Fallo la configuracion de la API." -ForegroundColor Red; exit 1 }

Write-Host "Configurando codebuddies-web..."
heroku config:set --app codebuddies-web `
  "NEXT_PUBLIC_PADDLE_CLIENT_TOKEN=$token" `
  "NEXT_PUBLIC_PADDLE_ENVIRONMENT=production" `
  "NEXT_PUBLIC_PADDLE_PRO_MONTHLY_PRICE_ID=$monthly" `
  "NEXT_PUBLIC_PADDLE_PRO_YEARLY_PRICE_ID=$yearly" `
  "NEXT_PUBLIC_PADDLE_CERTIFICATE_PRICE_ID=$certPrice" `
  "NEXT_PUBLIC_PADDLE_COIN_PRICE_ID_500=$c500" `
  "NEXT_PUBLIC_PADDLE_COIN_PRICE_ID_1100=$c1100" `
  "NEXT_PUBLIC_PADDLE_COIN_PRICE_ID_3400=$c3400" `
  "NEXT_PUBLIC_PADDLE_COIN_PRICE_ID_6000=$c6000" | Out-Null
if (-not $?) { Write-Host "Fallo la configuracion de la web." -ForegroundColor Red; exit 1 }

$apiKey = $null; $token = $null; $webhook = $null
Write-Host "Listo. Falta volver a desplegar la web (las NEXT_PUBLIC_* se hornean en el build): avisale a Claude." -ForegroundColor Green
