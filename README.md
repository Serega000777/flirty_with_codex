# FLIRTY — Production-Ready Firebase Dating Platform

FLIRTY — масштабируемая онлайн dating-платформа на Firebase с real backend-логикой, платежами, подписками, анонимными чатами и защитой от злоупотреблений.

## 1. Стек

- Firebase Authentication (Google, Apple, кастомный токен после Twilio OTP)
- Firestore (данные пользователей, мэтчи, чаты, транзакции)
- Firebase Storage (voice/video uploads)
- Cloud Functions (Node.js + Express API)
- Firebase Hosting (SPA deployment)
- Firebase Cloud Messaging (push)
- Cloudflare Turnstile (anti-bot)
- YooKassa API (МИР, T-Pay, SberPay, СБП)
- Twilio Verify (SMS OTP)
- Frontend: React + TypeScript + TailwindCSS

## 2. Структура проекта

```text
flirty-platform/
  .firebaserc
  firebase.json
  firestore.rules
  firestore.indexes.json
  storage.rules
  functions/
    package.json
    .env.example
    src/
      index.js
      middleware/
        auth.js
        subscription.js
      services/
        geo.js
        matching.js
        wallet.js
        turnstile.js
        twilio.js
        payments.js
  frontend/
    package.json
    .env.example
    index.html
    tsconfig.json
    vite.config.ts
    tailwind.config.ts
    postcss.config.cjs
    src/
      App.tsx
      main.tsx
      index.css
      lib/
        firebase.ts
        api.ts
      hooks/
        useAuth.tsx
      layouts/
        AppShell.tsx
      components/
        TurnstileWidget.tsx
        MatchingCard.tsx
        ActionButtons.tsx
        BottomNav.tsx
        ProfileModal.tsx
        SkeletonCard.tsx
      pages/
        AuthPage.tsx
        MatchingPage.tsx
        SearchPage.tsx
        MessagesPage.tsx
        ProfilePage.tsx
        SecretDatingPage.tsx
```

## 3. Firestore data model

Коллекции реализованы согласно ТЗ:

- `users`: профиль, `geo`, `subscriptionType`, `coinsBalance`, `realMoneyBalance`, `isVerified`
- `matches`: пары пользователей
- `chats`: участники, `lastMessage`, `updatedAt`
- `messages`: `chatId`, `senderId`, `type`, `contentURL`, `createdAt`
- `gifts`: название, картинка, цена в coins
- `transactions`: `topup`, `withdraw`, `gift`, `subscription`
- `anonymousChats`: секретные чаты
- `notifications`: уведомления пользователя

Дополнительно для антифрода:
- `likes`
- `rateLimits`
- `users/{uid}/viewed`
- `users/{uid}/blocked`

## 4. Реализованные backend endpoints

Базовый URL: `https://<region>-<project>.cloudfunctions.net/api`

- `POST /auth/phone/request-otp` — Turnstile + отправка OTP через Twilio
- `POST /auth/phone/verify` — проверка OTP и выдача Firebase custom token
- `POST /matching/candidates` — гео matching + фильтры
- `POST /likes` — like/dislike/superlike + mutual match => `matches` и `chats`
- `POST /matching/rewind` — rewind (Premium+)
- `POST /anonymous/start` — запуск анонимного чата
- `POST /messages/send` — text/voice/video (video Premium+), FCM push
- `POST /wallet/create-topup-session` — создание платежа (МИР/T-Pay/SberPay/СБП) для пополнения coins
- `POST /subscriptions/create-checkout-session` — создание платежа подписки (Premium/Ultra)
- `POST /wallet/send-gift` — списание coins, 50% в `realMoneyBalance` получателя
- `POST /wallet/withdraw` — заявка на вывод
- `POST /subscriptions/validate` — middleware-friendly проверка tier

Фоновые функции:
- `createUserProfileOnAuth` — создание Firestore профиля на первый вход
- `onMessageCreate` — запись notification
- `paymentWebhook` — подтверждение top-up/subscription после платежа

## 5. Matching алгоритм

- Гео-фильтрация через geohash bounds (`geofire-common`)
- Сортировка кандидатов по расстоянию (ASC)
- Фильтры: возраст, пол, радиус
- Исключение: текущий пользователь, viewed, blocked
- Mutual like автоматически создает `match` + `chat`

## 6. Подписки

Тиры:
- `basic`
- `premium`
- `ultra`

Middleware `requireSubscription(minTier)` блокирует premium-only функции:
- rewind
- video messages
- super like
- (в коде можно расширить на boost/radius limits)

## 7. Безопасность

- Firestore rules с owner-check и server-only записью критичных коллекций
- JWT/ID-token verify в middleware (`verifyIdToken`)
- Rate limit в Firestore (`checkRateLimit`)
- Turnstile anti-bot в auth endpoint
- Twilio Verify для SMS OTP
- Webhook-secret verify для платежного провайдера
- Ограничения anti-abuse для лайков/сообщений

## 8. UI/UX

- Mobile-first layout
- Telegram-style bottom nav (mobile)
- Sidebar navigation (desktop)
- Floating matching button
- Matching card + action overlay: ❌ ❤️ 🎁 ↩
- Skeleton loader
- Минималистичный дизайн с primary `#8B004B`

## 9. Локальный запуск

### 9.1 Backend

```bash
cd flirty-platform/functions
npm install
cp .env.example .env
# заполните реальные ключи
npm run serve
```

### 9.2 Frontend

```bash
cd flirty-platform/frontend
npm install
cp .env.example .env
npm run dev
```

## 10. Deployment

1. Создайте Firebase проект и включите:
- Auth providers (Google, Apple)
- Firestore
- Storage
- Messaging

2. Настройте секреты/переменные:
- `TURNSTILE_SECRET`
- `TWILIO_*`
- `YOOKASSA_SHOP_ID`
- `YOOKASSA_SECRET_KEY`
- `PAYMENT_WEBHOOK_SECRET`
- `SUBSCRIPTION_PRICE_PREMIUM_RUB`
- `SUBSCRIPTION_PRICE_ULTRA_RUB`
- `APP_BASE_URL`

3. Соберите фронтенд:

```bash
cd flirty-platform/frontend
npm install
npm run build
```

4. Деплой Firebase:

```bash
cd flirty-platform
firebase deploy
```

Детальный пошаговый запуск: `flirty-platform/DEPLOY_CHECKLIST.md`

## 10.1 Git workflow

- Модель веток и правила: `flirty-platform/docs/GIT_WORKFLOW.md`
- Быстрое создание изолированной ветки для тестов/фич:

```powershell
cd flirty-platform
.\scripts\new-branch.ps1 -Type test -Name payment-flow
```

- Установка pre-commit hooks:

```powershell
cd flirty-platform
.\scripts\setup-hooks.ps1
```

## 11. Production рекомендации (обязательно перед запуском)

- Перенести rate limiting в Redis/MemoryStore (для высокой нагрузки)
- Добавить очереди (Pub/Sub + Cloud Tasks) для тяжелых операций
- Включить App Check
- Подключить Sentry/Cloud Logging alerting
- Добавить модерацию контента (Vision API + ручная)
- Добавить KYC/AML в вывод средств
- E2E тесты auth/payment/chat потоков

## 12. Что уже выполнено по ТЗ

- Реальная backend-архитектура на Firebase
- Twilio OTP + Turnstile
- Google/Apple login (frontend providers)
- Matching + mutual match
- Realtime чаты (Firestore listeners)
- Wallet/coins/gifts/withdraw
- Subscription middleware
- Security rules + indexes + storage rules
- Responsive frontend scaffold

Этот репозиторий — production-ready foundation. Для релиза нужно завершить DevOps/наблюдаемость, тесты, и hardening политики безопасности под вашу юрисдикцию.
