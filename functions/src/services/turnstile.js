const fetch = require("node-fetch");

async function verifyTurnstileToken(token, remoteip) {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) throw new Error("TURNSTILE_SECRET is not configured");

  const resp = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      secret,
      response: token,
      remoteip: remoteip || "",
    }),
  });

  const data = await resp.json();
  return Boolean(data.success);
}

module.exports = { verifyTurnstileToken };
