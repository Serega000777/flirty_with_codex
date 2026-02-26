const twilio = require("twilio");

function getTwilioClient() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const verifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!sid || !token || !verifyServiceSid) {
    throw new Error("Twilio env vars are missing");
  }
  return {
    client: twilio(sid, token),
    verifyServiceSid,
  };
}

async function sendOtp(phone) {
  const { client, verifyServiceSid } = getTwilioClient();
  return client.verify.v2.services(verifyServiceSid).verifications.create({
    to: phone,
    channel: "sms",
  });
}

async function verifyOtp(phone, code) {
  const { client, verifyServiceSid } = getTwilioClient();
  return client.verify.v2.services(verifyServiceSid).verificationChecks.create({
    to: phone,
    code,
  });
}

module.exports = { sendOtp, verifyOtp };
