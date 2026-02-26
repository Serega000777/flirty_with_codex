require("dotenv").config();

const express = require("express");
const cors = require("cors");
const functions = require("firebase-functions");
const { onRequest } = require("firebase-functions/v2/https");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { verifyFirebaseToken, checkRateLimit, db, admin } = require("./middleware/auth");
const { requireSubscription } = require("./middleware/subscription");
const { findCandidates } = require("./services/matching");
const { verifyTurnstileToken } = require("./services/turnstile");
const { sendOtp, verifyOtp } = require("./services/twilio");
const { createYooKassaPayment, getSubscriptionAmountByTier, mapPaymentMethod } = require("./services/payments");
const { coinsFromRub, computeGiftSplit } = require("./services/wallet");

const api = express();
api.use(cors({ origin: true }));
api.use(express.json({ limit: "1mb" }));
api.use((req, _res, next) => {
  functions.logger.info("api_request", {
    method: req.method,
    path: req.path,
    ip: req.ip,
    ua: req.headers["user-agent"] || "",
  });
  next();
});

async function ensureUserDocument(uid, overrides = {}) {
  const ref = db.collection("users").doc(uid);
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({
      id: uid,
      name: overrides.name || "Новый пользователь",
      age: overrides.age || 18,
      gender: overrides.gender || "unknown",
      bio: "",
      photos: [],
      geo: new admin.firestore.GeoPoint(55.751244, 37.618423),
      geoHash: "",
      subscriptionType: "basic",
      coinsBalance: 0,
      realMoneyBalance: 0,
      isVerified: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
}

async function enforceLikeAbuseGuard(uid) {
  const since = Date.now() - 10 * 60 * 1000;
  const threshold = 35;
  const snap = await db
    .collection("likes")
    .where("from", "==", uid)
    .where("createdAt", ">=", admin.firestore.Timestamp.fromMillis(since))
    .get();

  if (snap.size >= threshold) {
    await db.collection("users").doc(uid).set({ abuseFlag: "mass_like" }, { merge: true });
    throw new Error("Mass-like protection triggered");
  }
}

api.post("/auth/phone/request-otp", async (req, res) => {
  try {
    const { phone, turnstileToken } = req.body;
    if (!phone || !turnstileToken) {
      return res.status(400).json({ error: "phone and turnstileToken are required" });
    }

    const passed = await verifyTurnstileToken(turnstileToken, req.ip);
    if (!passed) return res.status(403).json({ error: "Turnstile failed" });

    await sendOtp(phone);
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: "OTP request failed", details: error.message });
  }
});

api.post("/auth/phone/verify", async (req, res) => {
  try {
    const { phone, code, turnstileToken } = req.body;
    if (!phone || !code || !turnstileToken) {
      return res.status(400).json({ error: "phone, code and turnstileToken are required" });
    }

    const passed = await verifyTurnstileToken(turnstileToken, req.ip);
    if (!passed) return res.status(403).json({ error: "Turnstile failed" });

    const check = await verifyOtp(phone, code);
    if (check.status !== "approved") {
      return res.status(401).json({ error: "Invalid OTP" });
    }

    let user;
    try {
      user = await admin.auth().getUserByPhoneNumber(phone);
    } catch (_) {
      user = await admin.auth().createUser({ phoneNumber: phone });
    }

    await ensureUserDocument(user.uid);
    const customToken = await admin.auth().createCustomToken(user.uid, { login: "phone" });

    return res.json({ token: customToken, uid: user.uid });
  } catch (error) {
    return res.status(500).json({ error: "OTP verify failed", details: error.message });
  }
});

api.post("/matching/candidates", verifyFirebaseToken, async (req, res) => {
  try {
    const userSnap = await db.collection("users").doc(req.user.uid).get();
    if (!userSnap.exists) return res.status(404).json({ error: "User profile not found" });

    const user = userSnap.data();
    const filters = {
      ageMin: req.body.ageMin,
      ageMax: req.body.ageMax,
      gender: req.body.gender || "any",
    };
    const radiusKm = Number(req.body.radiusKm || 20);

    const candidates = await findCandidates({
      db,
      uid: req.user.uid,
      userGeo: user.geo,
      radiusKm,
      filters,
    });

    return res.json({ items: candidates });
  } catch (error) {
    return res.status(500).json({ error: "Matching failed", details: error.message });
  }
});

api.post("/likes", verifyFirebaseToken, async (req, res) => {
  try {
    await checkRateLimit(req.user.uid, "likes", 80, 60 * 60 * 1000);
    await enforceLikeAbuseGuard(req.user.uid);
    const { targetUserId, action } = req.body;
    if (!targetUserId || !["like", "dislike", "superlike"].includes(action)) {
      return res.status(400).json({ error: "Invalid payload" });
    }
    if (targetUserId === req.user.uid) {
      return res.status(400).json({ error: "Self-like is not allowed" });
    }

    if (action === "superlike") {
      const u = await db.collection("users").doc(req.user.uid).get();
      if ((u.data()?.subscriptionType || "basic") === "basic") {
        return res.status(403).json({ error: "Super Like available for Premium and Ultra" });
      }
    }

    const likeRef = db.collection("likes").doc(`${req.user.uid}_${targetUserId}`);
    await likeRef.set({
      from: req.user.uid,
      to: targetUserId,
      action,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    if (action === "dislike") {
      await db.collection("users").doc(req.user.uid).collection("viewed").doc(targetUserId).set({
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return res.json({ match: false });
    }

    const reverseLike = await db.collection("likes").doc(`${targetUserId}_${req.user.uid}`).get();
    if (!reverseLike.exists || !["like", "superlike"].includes(reverseLike.data().action)) {
      return res.json({ match: false });
    }

    const matchId = [req.user.uid, targetUserId].sort().join("_");
    const chatId = `chat_${matchId}`;
    await db.runTransaction(async (tx) => {
      tx.set(db.collection("matches").doc(matchId), {
        user1: req.user.uid,
        user2: targetUserId,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });

      tx.set(db.collection("chats").doc(chatId), {
        participants: [req.user.uid, targetUserId],
        lastMessage: "",
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });

      tx.set(db.collection("notifications").doc(), {
        userId: targetUserId,
        type: "match",
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    return res.json({ match: true, chatId, matchId });
  } catch (error) {
    return res.status(500).json({ error: "Like failed", details: error.message });
  }
});

api.post("/matching/rewind", verifyFirebaseToken, requireSubscription("premium"), async (req, res) => {
  try {
    const { targetUserId } = req.body;
    if (!targetUserId) return res.status(400).json({ error: "targetUserId required" });
    await db.collection("users").doc(req.user.uid).collection("viewed").doc(targetUserId).delete();
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: "Rewind failed", details: error.message });
  }
});

api.post("/anonymous/start", verifyFirebaseToken, async (req, res) => {
  try {
    const me = req.user.uid;
    const { gender, ageMin, ageMax } = req.body;

    const query = await db.collection("users")
      .where("gender", "==", gender || "female")
      .where("age", ">=", ageMin || 18)
      .where("age", "<=", ageMax || 99)
      .limit(20)
      .get();

    const candidate = query.docs.find((d) => d.id !== me);
    if (!candidate) return res.status(404).json({ error: "No compatible user available" });

    const doc = await db.collection("anonymousChats").add({
      user1: me,
      user2: candidate.id,
      active: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return res.json({ chatId: doc.id });
  } catch (error) {
    return res.status(500).json({ error: "Anonymous chat failed", details: error.message });
  }
});

api.post("/messages/send", verifyFirebaseToken, async (req, res) => {
  try {
    await checkRateLimit(req.user.uid, "messages", 120, 60 * 60 * 1000);
    const { chatId, type, contentURL, text } = req.body;
    if (!chatId || !type) return res.status(400).json({ error: "chatId and type required" });

    if (type === "video") {
      const userSnap = await db.collection("users").doc(req.user.uid).get();
      const tier = userSnap.data()?.subscriptionType || "basic";
      if (tier === "basic") {
        return res.status(403).json({ error: "Video messages available for Premium/Ultra" });
      }
    }

    const chatSnap = await db.collection("chats").doc(chatId).get();
    if (!chatSnap.exists) return res.status(404).json({ error: "Chat not found" });
    const chat = chatSnap.data();

    if (!chat.participants.includes(req.user.uid)) {
      return res.status(403).json({ error: "Chat access denied" });
    }

    const payloadContent = type === "text" ? (text || "") : contentURL;
    if (!payloadContent) return res.status(400).json({ error: "Message payload is empty" });

    const messageRef = db.collection("messages").doc();
    await db.runTransaction(async (tx) => {
      tx.set(messageRef, {
        chatId,
        senderId: req.user.uid,
        type,
        contentURL: payloadContent,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("chats").doc(chatId), {
        lastMessage: type === "text" ? payloadContent.slice(0, 140) : type,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
    });

    const receiverId = chat.participants.find((p) => p !== req.user.uid);
    const receiver = await db.collection("users").doc(receiverId).get();
    const fcmToken = receiver.data()?.fcmToken;

    if (fcmToken) {
      await admin.messaging().send({
        token: fcmToken,
        notification: {
          title: "Новое сообщение",
          body: type === "text" ? payloadContent.slice(0, 120) : `Тип сообщения: ${type}`,
        },
        data: { chatId },
      });
    }

    return res.json({ ok: true, messageId: messageRef.id });
  } catch (error) {
    return res.status(500).json({ error: "Message send failed", details: error.message });
  }
});

api.post("/wallet/create-topup-session", verifyFirebaseToken, async (req, res) => {
  try {
    const amountRub = Number(req.body.amountRub || 0);
    const paymentMethod = req.body.paymentMethod || "mir";
    const paymentMethodType = mapPaymentMethod(paymentMethod);
    if (!amountRub || amountRub < 50) {
      return res.status(400).json({ error: "Minimum top-up is 50 RUB" });
    }
    if (!paymentMethodType) {
      return res.status(400).json({ error: "Supported methods: mir, sbp, tinkoff_pay, sber_pay" });
    }

    const txRef = db.collection("transactions").doc();
    await txRef.set({
      userId: req.user.uid,
      type: "topup",
      amount: amountRub,
      status: "pending",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const payment = await createYooKassaPayment({
      amountRub,
      description: "Пополнение FLIRTY Coins",
      paymentMethodType,
      metadata: {
        txId: txRef.id,
        userId: req.user.uid,
        type: "topup",
        amountRub: String(amountRub),
      },
      returnPath: "/wallet?status=success",
    });
    await txRef.set({ provider: "yookassa", providerPaymentId: payment.id }, { merge: true });

    return res.json({ url: payment.confirmation?.confirmation_url, paymentId: payment.id });
  } catch (error) {
    return res.status(500).json({ error: "Top-up session failed", details: error.message });
  }
});

api.post("/subscriptions/create-checkout-session", verifyFirebaseToken, async (req, res) => {
  try {
    const { tier } = req.body;
    const paymentMethod = req.body.paymentMethod || "sbp";
    const paymentMethodType = mapPaymentMethod(paymentMethod);
    const amountRub = getSubscriptionAmountByTier(tier);
    if (!amountRub || !["premium", "ultra"].includes(tier)) {
      return res.status(400).json({ error: "Available tiers for payment: premium, ultra" });
    }
    if (!paymentMethodType) {
      return res.status(400).json({ error: "Supported methods: mir, sbp, tinkoff_pay, sber_pay" });
    }

    const txRef = db.collection("transactions").doc();
    await txRef.set({
      userId: req.user.uid,
      type: "subscription",
      amount: amountRub,
      status: "pending",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const payment = await createYooKassaPayment({
      amountRub,
      description: `Подписка FLIRTY ${tier.toUpperCase()}`,
      paymentMethodType,
      metadata: {
        txId: txRef.id,
        type: "subscription",
        tier,
        userId: req.user.uid,
      },
      returnPath: "/profile?sub=success",
    });
    await txRef.set({ provider: "yookassa", providerPaymentId: payment.id }, { merge: true });

    return res.json({ url: payment.confirmation?.confirmation_url, paymentId: payment.id });
  } catch (error) {
    return res.status(500).json({ error: "Subscription checkout failed", details: error.message });
  }
});

api.post("/wallet/send-gift", verifyFirebaseToken, async (req, res) => {
  try {
    const { toUserId, giftId } = req.body;
    if (!toUserId || !giftId) return res.status(400).json({ error: "toUserId and giftId required" });

    const giftSnap = await db.collection("gifts").doc(giftId).get();
    if (!giftSnap.exists) return res.status(404).json({ error: "Gift not found" });
    const gift = giftSnap.data();

    await db.runTransaction(async (tx) => {
      const senderRef = db.collection("users").doc(req.user.uid);
      const recipientRef = db.collection("users").doc(toUserId);
      const senderSnap = await tx.get(senderRef);
      const recipientSnap = await tx.get(recipientRef);

      const sender = senderSnap.data();
      const recipient = recipientSnap.data();
      if (!sender || !recipient) throw new Error("User not found");
      if ((sender.coinsBalance || 0) < gift.priceCoins) throw new Error("Insufficient coins");

      const split = computeGiftSplit(gift.priceCoins);
      tx.update(senderRef, { coinsBalance: (sender.coinsBalance || 0) - gift.priceCoins });
      tx.update(recipientRef, { realMoneyBalance: (recipient.realMoneyBalance || 0) + split.recipientRub });

      tx.set(db.collection("transactions").doc(), {
        userId: req.user.uid,
        type: "gift",
        amount: gift.priceCoins,
        status: "success",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: "Gift send failed", details: error.message });
  }
});

api.post("/wallet/withdraw", verifyFirebaseToken, async (req, res) => {
  try {
    const amount = Number(req.body.amount || 0);
    if (!amount || amount < 500) {
      return res.status(400).json({ error: "Минимальный вывод: 500 RUB" });
    }

    await db.runTransaction(async (tx) => {
      const userRef = db.collection("users").doc(req.user.uid);
      const userSnap = await tx.get(userRef);
      const user = userSnap.data();
      if (!user) throw new Error("User not found");
      if ((user.realMoneyBalance || 0) < amount) throw new Error("Недостаточный баланс");

      tx.update(userRef, { realMoneyBalance: (user.realMoneyBalance || 0) - amount });
      tx.set(db.collection("transactions").doc(), {
        userId: req.user.uid,
        type: "withdraw",
        amount,
        status: "pending",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: "Withdraw request failed", details: error.message });
  }
});

api.post("/chats/typing", verifyFirebaseToken, async (req, res) => {
  try {
    const { chatId, isTyping } = req.body;
    if (!chatId || typeof isTyping !== "boolean") {
      return res.status(400).json({ error: "chatId and boolean isTyping required" });
    }

    const chatRef = db.collection("chats").doc(chatId);
    const chatSnap = await chatRef.get();
    if (!chatSnap.exists) return res.status(404).json({ error: "Chat not found" });
    const chat = chatSnap.data();
    if (!chat.participants.includes(req.user.uid)) {
      return res.status(403).json({ error: "Chat access denied" });
    }

    await chatRef.set(
      {
        typing: {
          [req.user.uid]: isTyping,
        },
      },
      { merge: true },
    );
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: "Typing update failed", details: error.message });
  }
});

api.post("/subscriptions/validate", verifyFirebaseToken, async (req, res) => {
  try {
    const userSnap = await db.collection("users").doc(req.user.uid).get();
    if (!userSnap.exists) return res.status(404).json({ error: "User profile not found" });
    const tier = userSnap.data().subscriptionType || "basic";
    return res.json({ tier, valid: true });
  } catch (error) {
    return res.status(500).json({ error: "Validation failed", details: error.message });
  }
});

exports.api = onRequest({ region: "europe-west1", memory: "512MiB", timeoutSeconds: 60 }, api);

exports.createUserProfileOnAuth = functions.auth.user().onCreate(async (user) => {
  const ref = db.collection("users").doc(user.uid);
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({
      id: user.uid,
      name: user.displayName || "Новый пользователь",
      age: 18,
      gender: "unknown",
      bio: "",
      photos: user.photoURL ? [user.photoURL] : [],
      geo: new admin.firestore.GeoPoint(55.751244, 37.618423),
      geoHash: "",
      subscriptionType: "basic",
      coinsBalance: 0,
      realMoneyBalance: 0,
      isVerified: !!user.phoneNumber,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
});

exports.onMessageCreate = onDocumentCreated({ document: "messages/{messageId}", region: "europe-west1" }, async (event) => {
  const data = event.data?.data();
  if (!data) return;
  const chatSnap = await db.collection("chats").doc(data.chatId).get();
  if (!chatSnap.exists) return;
  const participants = chatSnap.data().participants || [];
  const receiverId = participants.find((p) => p !== data.senderId);
  if (!receiverId) return;

  await db.collection("notifications").add({
    userId: receiverId,
    type: "new_message",
    read: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
});

exports.paymentWebhook = onRequest({ region: "europe-west1" }, async (req, res) => {
  try {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret) return res.status(500).send("Webhook secret missing");
    if (req.headers["x-flirty-webhook-secret"] !== secret) {
      return res.status(401).send("Invalid webhook secret");
    }

    const event = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const payment = event.object || {};
    const paymentId = payment.id;
    const paymentStatus = payment.status;
    const metadata = payment.metadata || {};
    const txId = metadata.txId;
    const type = metadata.type;
    const userId = metadata.userId;
    const amountRub = Number(payment.amount?.value || metadata.amountRub || 0);

    if (!paymentId || !txId || !userId || !type) return res.status(200).send("ignored");

    const txRef = db.collection("transactions").doc(txId);
    const txSnap = await txRef.get();
    if (!txSnap.exists) return res.status(404).send("transaction not found");
    if (txSnap.data().status === "success") return res.status(200).send("ok");

    if (paymentStatus === "succeeded") {
      if (type === "topup") {
        const coins = coinsFromRub(amountRub);
        await db.runTransaction(async (tx) => {
          const userRef = db.collection("users").doc(userId);
          const userSnap = await tx.get(userRef);
          const user = userSnap.data() || {};
          tx.set(userRef, { coinsBalance: (user.coinsBalance || 0) + coins }, { merge: true });
          tx.set(txRef, { status: "success", providerPaymentId: paymentId, confirmedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
        });
      } else if (type === "subscription") {
        const tier = metadata.tier;
        if (tier && ["premium", "ultra", "basic"].includes(tier)) {
          await db.collection("users").doc(userId).set({ subscriptionType: tier }, { merge: true });
          await txRef.set({ status: "success", providerPaymentId: paymentId, confirmedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
        } else {
          await txRef.set({ status: "failed", providerPaymentId: paymentId }, { merge: true });
        }
      }
    } else if (["canceled", "failed"].includes(paymentStatus)) {
      await txRef.set({ status: "failed", providerPaymentId: paymentId }, { merge: true });
    }

    return res.status(200).send("ok");
  } catch (error) {
    return res.status(500).send(error.message);
  }
});
