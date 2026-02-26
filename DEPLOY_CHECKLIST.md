# FLIRTY Production Onboarding Checklist

## 1. Firebase проект

1. Создайте проект Firebase (Blaze plan обязателен для Functions/YooKassa/Twilio прод-нагрузки).
2. Включите Firestore (Native mode), Storage, Cloud Messaging.
3. В Firebase Auth включите providers:
- Google
- Apple
- Phone

## 2. Firebase CLI и деплой-конфиг

```bash
cd flirty-platform
firebase login
firebase use --add
```

Проверьте `.firebaserc` и `firebase.json`.

## 3. Переменные окружения Functions

Заполните `flirty-platform/functions/.env`:

- `TURNSTILE_SECRET`
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_VERIFY_SERVICE_SID`
- `YOOKASSA_SHOP_ID`
- `YOOKASSA_SECRET_KEY`
- `PAYMENT_WEBHOOK_SECRET`
- `SUBSCRIPTION_PRICE_PREMIUM_RUB`
- `SUBSCRIPTION_PRICE_ULTRA_RUB`
- `APP_BASE_URL`

## 4. Turnstile

1. Создайте site в Cloudflare Turnstile.
2. В `flirty-platform/frontend/.env` установите `VITE_TURNSTILE_SITE_KEY`.
3. `TURNSTILE_SECRET` храните только в backend env.

## 5. Twilio Verify (OTP)

1. В Twilio Console создайте Verify Service.
2. Скопируйте SID сервиса в `TWILIO_VERIFY_SERVICE_SID`.
3. Протестируйте:
- `POST /auth/phone/request-otp`
- `POST /auth/phone/verify`

## 6. YooKassa

1. Подключите магазин YooKassa и получите `shop_id` + `secret_key`.
2. Настройте webhook endpoint:
- `https://<region>-<project>.cloudfunctions.net/paymentWebhook`
3. Передавайте заголовок `x-flirty-webhook-secret` со значением `PAYMENT_WEBHOOK_SECRET`.
4. Используйте методы оплаты: `mir`, `tinkoff_pay`, `sber_pay`, `sbp`.

## 7. Frontend env

Заполните `flirty-platform/frontend/.env`:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_API_BASE_URL`
- `VITE_TURNSTILE_SITE_KEY`

## 8. Локальная проверка

```bash
cd flirty-platform/functions
npm install
npm run serve

cd ../frontend
npm install
npm run dev
```

## 9. Прод-деплой

```bash
cd flirty-platform/frontend
npm run build

cd ..
firebase deploy
```

## 10. Минимум перед релизом

1. Включить Firebase App Check (Web + Functions enforcement).
2. Подключить мониторинг ошибок и алерты (Cloud Logging, Error Reporting).
3. Запретить неизвестные домены в auth redirect и CORS.
4. Сделать ручную/авто модерацию медиа.
5. Прогнать нагрузочный тест matching/messages.
