const mentioned = (ctx) => ctx.msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
const targets = (ctx) => mentioned(ctx).length ? mentioned(ctx) : (ctx.msg.message?.extendedTextMessage?.contextInfo?.participant ? [ctx.msg.message.extendedTextMessage.contextInfo.participant] : []);

export default {
  name: "groupinfo",
  aliases: ["infogc"],
  category: "group",
  group: true,
  async execute(ctx) {
    const meta = ctx.groupMeta;
    await ctx.reply(`〔 GROUP DOSSIER 〕\nName       : ${meta?.subject || "-"}\nMembers    : ${ctx.participants.length}\nCreated by : ${meta?.owner?.split("@")[0] || "-"}\nWelcome    : ${ctx.db.group(ctx.jid).welcome ? "ON" : "OFF"}\nAnti-link  : ${ctx.db.group(ctx.jid).antiLink ? "ON" : "OFF"}`);
  }
};

export const welcome = {
  name: "welcome",
  aliases: ["setwelcome"],
  category: "group",
  group: true,
  admin: true,
  async execute(ctx) {
    const value = (ctx.args[0] || "").toLowerCase();
    if (!["on", "off"].includes(value)) return ctx.reply("Format: .welcome on/off");
    ctx.db.group(ctx.jid).welcome = value === "on";
    await ctx.reply(`Welcome message: ${value.toUpperCase()}`);
  }
};

export const antilink = {
  name: "antilink",
  aliases: ["linkguard"],
  category: "group",
  group: true,
  admin: true,
  async execute(ctx) {
    const value = (ctx.args[0] || "").toLowerCase();
    if (!["on", "off"].includes(value)) return ctx.reply("Format: .antilink on/off");
    ctx.db.group(ctx.jid).antiLink = value === "on";
    await ctx.reply(`Link filter: ${value.toUpperCase()}`);
  }
};

export const tagall = {
  name: "tagall",
  aliases: ["everyone", "hidetag"],
  category: "group",
  group: true,
  admin: true,
  async execute(ctx) {
    const members = ctx.participants.map((p) => p.id);
    const title = ctx.text || "Attention, everyone.";
    const body = members.map((id) => "› @" + id.split("@")[0]).join("\n");
    await ctx.sock.sendMessage(ctx.jid, { text: `〔 GROUP NOTICE 〕\n${title}\n\n${body}`, mentions: members }, { quoted: ctx.msg });
  }
};

export const kick = {
  name: "kick",
  aliases: ["remove"],
  category: "group",
  group: true,
  admin: true,
  botAdmin: true,
  async execute(ctx) {
    const list = targets(ctx);
    if (!list.length) return ctx.reply("Tag atau reply pesan target.");
    await ctx.sock.groupParticipantsUpdate(ctx.jid, list, "remove");
    await ctx.reply("Permintaan penghapusan anggota dikirim.");
  }
};

export const promote = {
  name: "promote",
  aliases: [],
  category: "group",
  group: true,
  admin: true,
  botAdmin: true,
  async execute(ctx) {
    const list = targets(ctx);
    if (!list.length) return ctx.reply("Tag atau reply pesan target.");
    await ctx.sock.groupParticipantsUpdate(ctx.jid, list, "promote");
    await ctx.reply("Role admin diperbarui.");
  }
};

export const demote = {
  name: "demote",
  aliases: [],
  category: "group",
  group: true,
  admin: true,
  botAdmin: true,
  async execute(ctx) {
    const list = targets(ctx);
    if (!list.length) return ctx.reply("Tag atau reply pesan target.");
    await ctx.sock.groupParticipantsUpdate(ctx.jid, list, "demote");
    await ctx.reply("Role admin diperbarui.");
  }
};

export const groupAccess = {
  name: "close",
  aliases: ["open"],
  category: "group",
  group: true,
  admin: true,
  botAdmin: true,
  async execute(ctx) {
    const mode = ctx.command === "close" ? "announcement" : "not_announcement";
    await ctx.sock.groupSettingUpdate(ctx.jid, mode);
    await ctx.reply(ctx.command === "close" ? "Grup ditutup untuk anggota." : "Grup dibuka untuk anggota.");
  }
};

export const linkgc = {
  name: "linkgc",
  aliases: ["gclink"],
  category: "group",
  group: true,
  async execute(ctx) {
    const code = await ctx.sock.groupInviteCode(ctx.jid);
    await ctx.reply("https://chat.whatsapp.com/" + code);
  }
};
