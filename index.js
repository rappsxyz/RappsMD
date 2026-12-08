import "dotenv/config";
import makeWASocket, {
  Browsers, DisconnectReason, fetchLatestBaileysVersion, useMultiFileAuthState
} from "@whiskeysockets/baileys";
import pino from "pino";
import config from "./config.js";
import { Database } from "./src/database.js";
import { handleMessage, loadPlugins } from "./src/router.js";
import { notifyAll } from "./src/notifier.js";

const db = new Database(config.databaseFile);
const logger = pino({ level: "silent" });
let reconnecting = false;

console.log("\n╭──────────────────────────────────────╮");
console.log("│          R A P P S M D               │");
console.log("│       WHATSAPP AUTOMATION ENGINE     │");
console.log("╰──────────────────────────────────────╯");
console.log("[BOOT] Preparing command modules...");

async function connect() {
  const { state, saveCreds } = await useMultiFileAuthState(config.sessionDir);
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    logger,
    auth: state,
    browser: Browsers.ubuntu("Chrome"),
    printQRInTerminal: false,
    markOnlineOnConnect: false,
    syncFullHistory: false,
    generateHighQualityLinkPreview: false
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === "connecting") console.log("[LINK] Connecting to WhatsApp...");
    if (connection === "open") {
      reconnecting = false;
      console.log(`[ONLINE] ${config.botName} connected as ${sock.user?.id || "WhatsApp account"}`);
      await notifyAll(sock, config, db, `〔 RAPPSMD ONLINE 〕\nBot ${config.botName} berhasil terhubung.`).catch(() => {});
    }
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        console.error("[AUTH] Session logged out. Remove session folder and pair again.");
        process.exit(1);
      }
      if (!reconnecting) {
        reconnecting = true;
        console.log("[LINK] Connection closed. Reconnecting...");
        setTimeout(() => { reconnecting = false; connect().catch(console.error); }, 3000);
      }
    }
  });

  if (!state.creds.registered && config.pairingNumber) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(config.pairingNumber);
        console.log("\n╭──────── PAIRING CODE ────────╮");
        console.log(`│       ${code.match(/.{1,4}/g)?.join("-") || code}       │`);
        console.log("╰──────────────────────────────╯");
        console.log("Enter this code in WhatsApp > Linked devices > Link with phone number.");
      } catch (error) {
        console.error("[PAIRING]", error.message);
      }
    }, 1800);
  } else if (!state.creds.registered) {
    console.log("[AUTH] Set PAIRING_NUMBER in .env to request a pairing code.");
  }

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const msg of messages) {
      try { await handleMessage(sock, msg, db, config); }
      catch (error) { console.error("[MESSAGE]", error); }
    }
  });

  sock.ev.on("group-participants.update", async (event) => {
    const settings = db.group(event.id);
    if (!settings.welcome) return;
    const meta = await sock.groupMetadata(event.id).catch(() => null);
    const name = meta?.subject || "grup ini";
    for (const participant of event.participants) {
      const action = event.action === "add" ? "bergabung ke" : event.action === "remove" ? "keluar dari" : "";
      if (action) await sock.sendMessage(event.id, {
        text: `〔 GROUP RADAR 〕\n@ ${participant.split("@")[0]} ${action} ${name}.`,
        mentions: [participant]
      }).catch(() => {});
    }
  });

  return sock;
}

await loadPlugins();
console.log("[BOOT] Database ready.");
await connect();

process.on("SIGINT", () => { db.save(); console.log("\n[STOP] Database saved."); process.exit(0); });
process.on("SIGTERM", () => { db.save(); process.exit(0); });
