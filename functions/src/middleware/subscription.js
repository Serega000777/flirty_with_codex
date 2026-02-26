const { db } = require("./auth");

const tiers = {
  basic: 0,
  premium: 1,
  ultra: 2,
};

function requireSubscription(minTier = "premium") {
  return async (req, res, next) => {
    try {
      const userRef = db.collection("users").doc(req.user.uid);
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        return res.status(404).json({ error: "User profile not found" });
      }

      const userTier = (userSnap.data().subscriptionType || "basic").toLowerCase();
      if ((tiers[userTier] ?? -1) < (tiers[minTier] ?? 0)) {
        return res.status(403).json({
          error: "Subscription required",
          requiredTier: minTier,
          currentTier: userTier,
        });
      }

      req.userProfile = userSnap.data();
      return next();
    } catch (error) {
      return res.status(500).json({ error: "Subscription middleware error", details: error.message });
    }
  };
}

module.exports = { requireSubscription, tiers };
