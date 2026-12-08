import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderMenu } from "./menu.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../plugins");
const plugins = new Map();
const started = Date.now();

async function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.isFile() && entry.name.endsWith(".js")) {
      const mod = await import(pathToFileURL(full).href);
      const candidates = Object.values(mod).flatMap((value) => Array.isArray(value) ? value : [value]);
      for (const candidate of candidates) {
        if (!candidate?.name || typeof candidate.execute !== "function") continue;
        plugins.set(candidate.name, candidate);
        for (const alias of candidate.aliases || []) plugins.set(alias, candidate);
      }
    }
  }
}

export async function loadPlugins() {
  await walk(root);
  console.log(`[RappsMD] ${plugins.size} command aliases loaded`);
}

const getText = (m) =>
  m.message?.conversation ||
  m.message?.extendedTextMessage?.text ||
  m.message?.imageMessage?.caption ||
  m.message?.videoMessage?.caption ||
  m.message?.documentMessage?.caption || "";

const digits = (jid = "") => jid.split("@")[0].split(":")[0];

export async function handleMessage(sock, msg, db, config) {
  if (!msg.message || msg.key.fromMe) return;
  const jid = msg.key.remoteJid;
  if (!jid || jid === "status@broadcast") return;
  const isGroup = jid.endsWith("@g.us");
  const senderJid = isGroup ? (msg.key.participant || "") : jid;
  const senderNumber = digits(senderJid);
  const owner = config.ownerNumbers.includes(senderNumber);
  const body = getText(msg).trim();
  db.data.stats.messages++;

  const groupMeta = isGroup ? await sock.groupMetadata(jid).catch(() => null) : null;
  const participants = groupMeta?.participants || [];
  const botNumber = sock.user?.id?.split(":")[0].split("@")[0];
  const botJid = botNumber ? botNumber + "@s.whatsapp.net" : "";
  const sameJid = (a, b) => (a || "").split(":")[0] === (b || "").split(":")[0];
  const senderIsAdmin = participants.some((p) => sameJid(p.id, senderJid) && (p.admin === "admin" || p.admin === "superadmin"));
  const botIsAdmin = participants.some((p) => sameJid(p.id, botJid) && (p.admin === "admin" || p.admin === "superadmin"));

  if (isGroup) {
    const settings = db.group(jid);
    if (settings.antiLink && !owner && !senderIsAdmin && /https?:\/\/|chat\.whatsapp\.com\//i.test(body)) {
      if (botIsAdmin) {
        await sock.sendMessage(jid, { delete: msg.key }).catch(() => {});
        await sock.sendMessage(jid, { text: "〔 LINK FILTER 〕\nTautan terdeteksi. Pesan dihapus sesuai aturan grup." });
      }
      db.save();
      return;
    }
  }

  const prefix = db.setting("prefix") || config.prefix;
  if (!body.startsWith(prefix)) { db.save(); return; }
  const parts = body.slice(prefix.length).trim().split(/\s+/);
  const command = (parts.shift() || "").toLowerCase();
  const args = parts;
  const text = args.join(" ");
  if (!command) return;

  const reply = (text, extra = {}) => sock.sendMessage(jid, { text: String(text), ...extra }, { quoted: msg });
  const react = (emoji) => sock.sendMessage(jid, { react: { text: emoji, key: msg.key } });
  const ctx = {
    sock, msg, db, config, jid, senderJid, senderNumber, isGroup, isOwner: owner,
    isAdmin: senderIsAdmin || owner, isBotAdmin: botIsAdmin, groupMeta,
    participants, prefix, command, args, text, reply, react,
    uptime: formatUptime(Date.now() - started)
  };

  if (db.setting("mode") === "self" && !owner) return;
  const plugin = plugins.get(command);
  if (!plugin) return;
  if (plugin.owner && !owner) return reply("Akses ditolak: perintah khusus owner.");
  if (plugin.group && !isGroup) return reply("Perintah ini hanya bisa digunakan di grup.");
  if (plugin.admin && !(senderIsAdmin || owner)) return reply("Perintah ini hanya untuk admin grup.");
  if (plugin.botAdmin && !botIsAdmin) return reply("Jadikan bot admin terlebih dahulu.");

  try {
    db.data.stats.commands++;
    await react("⏳");
    await plugin.execute(ctx);
    db.save();
  } catch (error) {
    console.error("[PLUGIN]", command, error);
    await reply("Terjadi kendala saat menjalankan perintah. Coba lagi sebentar.");
  }
}

function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${d}d ${h}h ${m}m`;
}
