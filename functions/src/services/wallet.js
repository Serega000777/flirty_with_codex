function coinsFromRub(amountRub) {
  return Math.max(0, Math.floor(amountRub));
}

function computeGiftSplit(priceCoins) {
  const recipientRub = Math.floor(priceCoins * 0.5);
  const platformCoins = priceCoins - recipientRub;
  return { recipientRub, platformCoins };
}

module.exports = { coinsFromRub, computeGiftSplit };
