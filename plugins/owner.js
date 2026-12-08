import { notifyAll } from "../src/notifier.js";

export default {
  name: "mode",
  aliases: ["botmode"],
  category: "owner",
  owner: true,
  async execute(ctx) {
    const value = (ctx.args[0] || "").toLowerCase();
    if (!["public", "self"].includes(value)) return ctx.reply("Format: .mode public/self");
    ctx.db.setSetting("mode", value);
    await ctx.reply("Engine mode: " + value.toUpperCase());
  }
};

export const setprefix = {
  name: "setprefix",
  aliases: [],
  category: "owner",
  owner: true,
  async execute(ctx) {
    const value = ctx.text.trim();
    if (!value || value.length > 3 || /\s/.test(value)) return ctx.reply("Prefix harus 1–3 karakter tanpa spasi.");
    ctx.db.setSetting("prefix", value);
    await ctx.reply("Prefix baru disimpan: " + value);
  }
};

export const notify = {
  name: "notify",
  aliases: ["notification"],
  category: "owner",
  owner: true,
  async execute(ctx) {
    const value = (ctx.args[0] || "").toLowerCase();
    if (!["on", "off"].includes(value)) return ctx.reply("Format: .notify on/off");
    ctx.db.setSetting("notifications", value === "on");
    await ctx.reply("Cross-platform notifications: " + value.toUpperCase());
  }
};

export const announce = {
  name: "announce",
  aliases: [],
  category: "owner",
  owner: true,
  async execute(ctx) {
    if (!ctx.text) return ctx.reply("Format: .announce pesan");
    const result = await notifyAll(ctx.sock, ctx.config, ctx.db, "〔 RAPPSMD ANNOUNCEMENT 〕\n" + ctx.text);
    const sent = result?.filter((r) => r.status === "fulfilled").length || 0;
    await ctx.reply(`Announcement dispatched to ${sent} configured destination(s).`);
  }
};

export const restart = {
  name: "restart",
  aliases: [],
  category: "owner",
  owner: true,
  async execute(ctx) {
    await ctx.reply("Restart signal accepted. Process manager should bring the engine back online.");
    setTimeout(() => process.exit(0), 800);
  }
};
