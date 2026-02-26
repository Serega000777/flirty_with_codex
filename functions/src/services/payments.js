const fetch = require("node-fetch");
const { randomUUID } = require("crypto");

const paymentMethodMap = {
  mir: "bank_card",
  sbp: "sbp",
  tinkoff_pay: "tinkoff_bank",
  sber_pay: "sberbank",
};

function mapPaymentMethod(method) {
  return paymentMethodMap[method] || null;
}

function getSubscriptionAmountByTier(tier) {
  const map = {
    basic: Number(process.env.SUBSCRIPTION_PRICE_BASIC_RUB || 0),
    premium: Number(process.env.SUBSCRIPTION_PRICE_PREMIUM_RUB || 0),
    ultra: Number(process.env.SUBSCRIPTION_PRICE_ULTRA_RUB || 0),
  };
  return map[tier] || 0;
}

async function createYooKassaPayment({ amountRub, description, paymentMethodType, metadata, returnPath = "/profile" }) {
  const shopId = process.env.YOOKASSA_SHOP_ID;
  const secretKey = process.env.YOOKASSA_SECRET_KEY;
  const appBaseUrl = process.env.APP_BASE_URL;
  if (!shopId || !secretKey || !appBaseUrl) {
    throw new Error("YOOKASSA_SHOP_ID/YOOKASSA_SECRET_KEY/APP_BASE_URL are required");
  }

  const body = {
    amount: {
      value: Number(amountRub).toFixed(2),
      currency: "RUB",
    },
    capture: true,
    confirmation: {
      type: "redirect",
      return_url: `${appBaseUrl}${returnPath}`,
    },
    description,
    metadata: metadata || {},
  };

  if (paymentMethodType) {
    body.payment_method_data = { type: paymentMethodType };
  }

  const resp = await fetch("https://api.yookassa.ru/v3/payments", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${shopId}:${secretKey}`).toString("base64")}`,
      "Content-Type": "application/json",
      "Idempotence-Key": randomUUID(),
    },
    body: JSON.stringify(body),
  });

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data.description || "Failed to create payment");
  }

  return data;
}

module.exports = {
  mapPaymentMethod,
  getSubscriptionAmountByTier,
  createYooKassaPayment,
};
