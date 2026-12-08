const line = "━━━━━━━━━━━━━━━━━━━━━━━━";
const section = (name, items) => `\n┏━〔 ${name} 〕\n${items.map((x) => "┃  " + x).join("\n")}\n┗━━━━━━━━━━━━━━━━━━`;

export function renderMenu({ botName, prefix, senderName, uptime, isOwner }) {
  const p = prefix;
  return [
    "╭────────────────────────╮",
    "│       R A P P S M D    │",
    "│   WHATSAPP COMMAND DECK │",
    "╰────────────────────────╯",
    "",
    `Halo, ${senderName || "operator"}.`,
    `ENGINE  : ${botName}`,
    `UPTIME  : ${uptime}`,
    `PREFIX  : ${p}`,
    line,
    section("QUICK ACCESS", [
      `${p}ping  — latency check`,
      `${p}profile — account card`,
      `${p}daily — claim daily points`,
      `${p}rank — points leaderboard`,
      `${p}calc <rumus> — calculator`,
      `${p}ai <pesan> — AI assistant`,
      `${p}sticker — image to sticker`,
      `${p}qr <teks> — generate QR`
    ]),
    section("GROUP CONTROL", [
      `${p}groupinfo — group overview`,
      `${p}welcome on/off — welcome message`,
      `${p}antilink on/off — link filter`,
      `${p}tagall <pesan> — mention members`,
      `${p}kick @user — remove member`,
      `${p}promote @user — make admin`,
      `${p}demote @user — revoke admin`,
      `${p}open / close — group access`
    ]),
    isOwner ? section("OWNER CONSOLE", [
      `${p}mode public/self`,
      `${p}setprefix <simbol>`,
      `${p}broadcast <pesan>`,
      `${p}notify on/off`,
      `${p}restart`
    ]) : "",
    "",
    "RAPPSMD / BUILD 1.0.0",
    "A small command deck for your WhatsApp."
  ].filter(Boolean).join("\n");
}
