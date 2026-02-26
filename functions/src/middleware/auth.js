const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

async function verifyFirebaseToken(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing Bearer token" });
  }

  const token = authHeader.split("Bearer ")[1];
  try {
    const decoded = await admin.auth().verifyIdToken(token, true);
    req.user = decoded;
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid token", details: error.message });
  }
}

async function checkRateLimit(uid, action, limit, intervalMs) {
  const now = Date.now();
  const bucket = Math.floor(now / intervalMs);
  const docId = `${uid}_${action}_${bucket}`;
  const ref = db.collection("rateLimits").doc(docId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists ? snap.data().count || 0 : 0;
    if (current >= limit) {
      throw new Error("Rate limit exceeded");
    }
    tx.set(
      ref,
      {
        uid,
        action,
        count: current + 1,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  });
}

module.exports = {
  verifyFirebaseToken,
  checkRateLimit,
  db,
  admin,
};
