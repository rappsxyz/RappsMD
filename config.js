/**
 * ALEYA MULTIDEVICE — konfigurasi utama
 * Developer: Rappsxyz
 *
 * Atur bagian yang diperlukan di bawah ini. Nomor WhatsApp memakai format
 * internasional tanpa tanda +, spasi, atau angka 0 di depan.
 */
import settings from "./src/settings/index.js";
import thumbnailSettings from "./src/settings/thumbnail.js";
import {
  attachHelpers,
  isOwner,
  isPartner,
  isPremium,
  isBanned,
  setBotNumber,
  isSelf,
  getOwnerName,
} from "./src/helper.js";

const { thumbUrl, thumbSize } = thumbnailSettings;

const config = {
  // IDENTITAS
  owner: { name: "Rappsxyz", number: ["628xxxxxxxxxx"] },
  bot: { name: "Aleya Multidevice", version: "1.0.0", developer: "Rappsxyz" },
  info: { website: "", grupwa: "" },

  // LOGIN WHATSAPP
  session: {
    pairingNumber: "",
    usePairingCode: true,
    folderName: "session",
    compact: true,
    autoClear: { enabled: true, intervalMinutes: 60 },
    backup: { keep: 3 },
  },

  // PENGATURAN UMUM
  mode: "public", // public = semua pengguna, self = owner saja
  command: { prefix: "." },
  energi: { enabled: true, default: 99999, premium: 99999999, owner: -1 },

  // TAMPILAN & SALURAN
  thumbUrl,
  thumbSize,
  sticker: { packname: "Aleya Multidevice", author: "Rappsxyz" },
  saluran: { id: "", name: "Aleya Multidevice", link: "" },

  // FITUR OTOMATIS
  features: {
    antiCall: false,
    blockIfCall: false,
    autoTyping: true,
    autoRead: true,
    logMessage: true,
    dailyLimitReset: true,
    smartTriggers: false,
  },

  // MENFESS / PESAN ANONIM
  menfess: {
    on: true,
    maxPanjang: 800,
    maxPerHari: 30,
    maxBalasPerHari: 30,
    maxPerTujuan: 10,
    jedaDetik: 15,
    biayaEnergi: 1,
    kedaluwarsaJam: 72,
    simpanHari: 14,
    laporBan: 3,
    blokirLink: true,
    blokirNomor: true,
    kataTerlarang: [],
  },

  // PENDAFTARAN
  registration: { enabled: false, rewards: { energi: 300, exp: 3000 } },
  welcome: { defaultEnabled: false },
  goodbye: { defaultEnabled: false },

  // DATABASE & BACKUP
  database: {
    path: "./database/main",
    autoClearCache: { enabled: true, intervalMinutes: 60 },
  },
  backup: { enabled: false, intervalHours: 24, retainDays: 7 },
  scheduler: { resetHour: 0, resetMinute: 0 },

  // INTEGRASI OPSIONAL
  vercel: { token: "" },

  // MODE PENGEMBANGAN
  dev: {
    enabled: process.env.NODE_ENV === "development",
    watchPlugins: true,
    watchSrc: false,
    debugLog: false,
  },

  errorTemplate: "Maaf, perintah {prefix}{command} sedang mengalami kendala.",

  // Pengaturan tambahan dari modul bawaan
  ...settings,
};

attachHelpers(config);

const getConfig = () => config;

export default config;
export {
  config,
  getConfig,
  isOwner,
  isPartner,
  isPremium,
  isBanned,
  setBotNumber,
  isSelf,
  getOwnerName,
};
