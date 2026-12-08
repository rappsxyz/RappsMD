const today = (tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export default {
  name: "profile",
  aliases: ["me", "akun"],
  category: "account",
  async execute(ctx) {
    const user = ctx.db.user(ctx.senderJid);
    await ctx.reply(`╭───〔 OPERATOR CARD 〕\n│ ID      : ${ctx.senderNumber}\n│ POINTS  : ${user.points}\n│ EXP     : ${user.exp}\n│ LEVEL   : ${user.level}\n│ JOINED  : ${new Date(user.joinedAt).toLocaleDateString("id-ID")}\n╰────────────────────`);
  }
};

export const daily = {
  name: "daily",
  aliases: ["claim"],
  category: "account",
  async execute(ctx) {
    const user = ctx.db.user(ctx.senderJid);
    const stamp = today(ctx.config.timezone);
    if (user.lastDaily === stamp) return ctx.reply("Daily reward hari ini sudah diklaim. Kembali lagi besok.");
    const reward = 100;
    user.lastDaily = stamp;
    user.points += reward;
    user.exp += 25;
    user.level = Math.max(1, Math.floor(user.exp / 250) + 1);
    await ctx.reply(`〔 DAILY SUPPLY 〕\n+ ${reward} points\n+ 25 EXP\nTotal points: ${user.points}\nSampai jumpa besok.`);
  }
};

export const rank = {
  name: "rank",
  aliases: ["leaderboard", "top"],
  category: "account",
  async execute(ctx) {
    const rows = Object.entries(ctx.db.data.users)
      .sort((a, b) => (b[1].points || 0) - (a[1].points || 0))
      .slice(0, 10);
    if (!rows.length) return ctx.reply("Belum ada data peringkat.");
    const lines = rows.map(([jid, u], i) => `${String(i + 1).padStart(2, "0")}. ${jid.split("@")[0]} — ${u.points || 0} pts`);
    await ctx.reply("〔 POINTS RANKING 〕\n" + lines.join("\n"));
  }
};
