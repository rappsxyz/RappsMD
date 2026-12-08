import { renderMenu } from "../src/menu.js";

export default {
  name: "menu",
  aliases: ["help", "allmenu", "start"],
  category: "main",
  async execute(ctx) {
    const name = ctx.msg.pushName || ctx.senderNumber;
    await ctx.reply(renderMenu({
      botName: ctx.config.botName,
      prefix: ctx.prefix,
      senderName: name,
      uptime: ctx.uptime,
      isOwner: ctx.isOwner
    }));
  }
};

export const commands = [
  {
    name: "ping", aliases: ["speed"], category: "main",
    async execute(ctx) {
      const now = Date.now();
      await ctx.reply(`〔 SIGNAL CHECK 〕\nLatency : ${Date.now() - (ctx.msg.messageTimestamp * 1000 || now)} ms\nUptime  : ${ctx.uptime}\nStatus  : OPERATIONAL`);
    }
  },
  {
    name: "botinfo", aliases: ["info"], category: "main",
    async execute(ctx) {
      await ctx.reply(`〔 ENGINE PROFILE 〕\nName       : ${ctx.config.botName}\nDeveloper  : ${ctx.config.ownerName}\nRuntime    : Node.js / Baileys\nCommands   : Modular plugins\nMessages   : ${ctx.db.data.stats.messages}\nExecutions : ${ctx.db.data.stats.commands}\nUptime     : ${ctx.uptime}`);
    }
  }
];
