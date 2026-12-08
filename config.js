import "dotenv/config";

const csv = (value) => (value || "").split(",").map((v) => v.trim()).filter(Boolean);

export default {
  botName: process.env.BOT_NAME || "RappsMD",
  ownerName: process.env.OWNER_NAME || "Rappsxyz",
  ownerNumbers: csv(process.env.OWNER_NUMBER).map((n) => n.replace(/\D/g, "")),
  pairingNumber: (process.env.PAIRING_NUMBER || "").replace(/\D/g, ""),
  prefix: process.env.PREFIX || ".",
  timezone: process.env.TIMEZONE || "Asia/Jakarta",
  openaiKey: process.env.OPENAI_API_KEY || "",
  openaiModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
  telegramToken: process.env.TELEGRAM_BOT_TOKEN || "",
  telegramChatId: process.env.TELEGRAM_CHAT_ID || "",
  waNotificationJid: process.env.WA_NOTIFICATION_JID || "",
  waChannelJid: process.env.WA_CHANNEL_JID || "",
  sessionDir: "./session",
  databaseFile: "./data/database.json"
};
