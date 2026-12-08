export async function notifyAll(sock, config, db, message) {
  if (db.setting("notifications") === false) return;
  const tasks = [];
  if (config.waNotificationJid) {
    tasks.push(sock.sendMessage(config.waNotificationJid, { text: message }));
  }
  if (config.waChannelJid) {
    tasks.push(sock.sendMessage(config.waChannelJid, { text: message }));
  }
  if (config.telegramToken && config.telegramChatId) {
    tasks.push(fetch(`https://api.telegram.org/bot${config.telegramToken}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: config.telegramChatId, text: message })
    }).then((r) => { if (!r.ok) throw new Error("Telegram notification failed"); }));
  }
  const results = await Promise.allSettled(tasks);
  return results;
}
