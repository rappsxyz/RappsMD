import QRCode from "qrcode";
import { evaluate } from "mathjs";
import sharp from "sharp";
import { downloadMediaMessage } from "@whiskeysockets/baileys";

export default {
  name: "calc",
  aliases: ["kalkulator"],
  category: "tools",
  async execute(ctx) {
    if (!ctx.text) return ctx.reply("Format: .calc 125 * (8 + 2)");
    if (!/^[0-9+\-*/().,%\s^]+$/.test(ctx.text)) return ctx.reply("Rumus hanya boleh berisi angka dan operator matematika.");
    const result = evaluate(ctx.text);
    if (typeof result !== "number" || !Number.isFinite(result)) return ctx.reply("Hasil tidak valid.");
    await ctx.reply(`〔 CALCULATOR 〕\n${ctx.text} = ${result}`);
  }
};

export const qr = {
  name: "qr",
  aliases: ["qrcode"],
  category: "tools",
  async execute(ctx) {
    if (!ctx.text) return ctx.reply("Format: .qr teks atau tautan");
    if (ctx.text.length > 1500) return ctx.reply("Teks terlalu panjang untuk QR.");
    const buffer = await QRCode.toBuffer(ctx.text, { width: 640, margin: 2, errorCorrectionLevel: "M" });
    await ctx.sock.sendMessage(ctx.jid, { image: buffer, caption: "〔 QR / DATA MATRIX 〕\nQR berhasil dibuat." }, { quoted: ctx.msg });
  }
};

export const sticker = {
  name: "sticker",
  aliases: ["s"],
  category: "media",
  async execute(ctx) {
    const quoted = ctx.msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const source = quoted ? { key: ctx.msg.key, message: quoted } : ctx.msg;
    const image = source.message?.imageMessage;
    if (!image) return ctx.reply("Kirim atau reply sebuah gambar dengan perintah .sticker");
    const input = await downloadMediaMessage(source, "buffer", {});
    const output = await sharp(input).rotate().resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 82 }).toBuffer();
    await ctx.sock.sendMessage(ctx.jid, { sticker: output }, { quoted: ctx.msg });
  }
};

export const ai = {
  name: "ai",
  aliases: ["ask"],
  category: "ai",
  async execute(ctx) {
    if (!ctx.config.openaiKey) return ctx.reply("AI belum dikonfigurasi. Isi OPENAI_API_KEY pada environment.");
    if (!ctx.text) return ctx.reply("Format: .ai jelaskan sesuatu");
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${ctx.config.openaiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: ctx.config.openaiModel,
        messages: [{ role: "system", content: "Kamu adalah asisten WhatsApp yang membantu, ringkas, dan aman." }, { role: "user", content: ctx.text }],
        temperature: 0.7
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "OpenAI request failed");
    await ctx.reply(data.choices?.[0]?.message?.content || "Tidak ada jawaban.");
  }
};
