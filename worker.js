const GH_OWNER = "rappsxyz";
const GH_REPO = "RappsMD-Database";
const GH_BRANCH = "main";
const DB_PATH = "database.json";
const MAX_MESSAGES = 500;
const SKIP_VOTES_REQUIRED = 10;

const cors = {
  // Public frontend is served from both the custom domain and the GitHub Pages URL.
  // The API does not use browser cookies or credentialed requests.
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors }
  });
}

function githubHeaders(env) {
  return {
    "Authorization": "Bearer " + env.GITHUB_TOKEN,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "RappsMD-Worker"
  };
}

async function readDatabase(env) {
  const url = "https://api.github.com/repos/" + GH_OWNER + "/" + GH_REPO + "/contents/" + DB_PATH + "?ref=" + GH_BRANCH;
  const res = await fetch(url, { headers: githubHeaders(env) });
  if (res.status === 404) return { sha: null, data: { users: [], messages: [], rooms: [], friendships: [], friendRequests: [], privateMessages: [], stories: [] } };
  if (!res.ok) throw new Error("GitHub read failed: " + res.status + " " + await res.text());
  const file = await res.json();
  const raw = atob(file.content.replace(/\n/g, ""));
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  const data = JSON.parse(new TextDecoder().decode(bytes));
  data.users = data.users || [];
  data.messages = data.messages || [];
  data.rooms = data.rooms || [];
  data.friendships = data.friendships || [];
  data.friendRequests = data.friendRequests || [];
  data.privateMessages = data.privateMessages || [];
  data.stories = data.stories || [];
  return { sha: file.sha, data };
}

function toBase64(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function saveDatabase(env, data, sha) {
  const url = "https://api.github.com/repos/" + GH_OWNER + "/" + GH_REPO + "/contents/" + DB_PATH;
  const body = {
    message: "Update RappsMD community database",
    content: toBase64(JSON.stringify(data, null, 2)),
    branch: GH_BRANCH
  };
  if (sha) body.sha = sha;
  const res = await fetch(url, {
    method: "PUT",
    headers: { ...githubHeaders(env), "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error("GitHub write failed: " + res.status + " " + await res.text());
}

async function mutate(env, fn) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await readDatabase(env);
    const data = current.data;
    const result = fn(data);
    try {
      await saveDatabase(env, data, current.sha);
      return { data, result };
    } catch (error) {
      if (!String(error.message).includes("409") && !String(error.message).includes("422")) throw error;
    }
  }
  throw new Error("Database sedang sibuk, coba lagi.");
}

function cleanUsername(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_. -]{3,24}$/.test(value.trim()) ? value.trim() : "";
}
function cleanCode(value) {
  return typeof value === "string" && /^[A-Z0-9]{6}$/.test(value.toUpperCase()) ? value.toUpperCase() : "";
}
function cleanDisplayName(value, fallback) {
  if (typeof value !== "string") return fallback;
  const name = value.trim().split(" ").filter(Boolean).join(" ").slice(0, 32);
  return name || fallback;
}
const BORDER_COLORS = ["red", "blue", "purple", "gold", "rainbow"];
const CHECK_COLORS = ["blue", "red", "black", "gray", "rainbow"];
function pruneRoom(room, now = Date.now()) {
  room.members = Array.isArray(room.members) ? room.members : [];
  room.memberSeen = room.memberSeen && typeof room.memberSeen === "object" ? room.memberSeen : {};
  let changed = false;
  const cutoff = now - 40000;
  const before = room.members.length;
  room.members = room.members.filter(name => {
    const key = String(name).toLowerCase();
    if (!room.memberSeen[key]) {
      room.memberSeen[key] = now;
      changed = true;
      return true;
    }
    if (Number(room.memberSeen[key]) < cutoff) {
      delete room.memberSeen[key];
      changed = true;
      return false;
    }
    return true;
  });
  if (room.members.length !== before) changed = true;
  if (!room.members.length && !room.closedAt) {
    room.videoId = ""; room.title = ""; room.playing = false; room.position = 0;
    room.closedAt = new Date(now).toISOString(); room.updatedAt = now; changed = true;
  } else if (room.members.length && !room.members.some(name => name.toLowerCase() === String(room.host || "").toLowerCase())) {
    room.host = room.members[0]; room.updatedAt = now; changed = true;
  }
  return changed;
}
function closeRoom(room, now = Date.now()) {
  room.members = []; room.memberSeen = {}; room.videoId = ""; room.title = "";
  room.playing = false; room.position = 0; room.votes = [];
  room.closedAt = new Date(now).toISOString(); room.updatedAt = now;
}
function findRoom(db, code) {
  return (db.rooms || []).find(room => room.code === code);
}
function roomSnapshot(room) {
  const elapsed = room.playing && room.updatedAt ? Math.max(0, (Date.now() - room.updatedAt) / 1000) : 0;
  return {
    ...room,
    position: Math.max(0, Number(room.position || 0) + elapsed),
    skipRequired: SKIP_VOTES_REQUIRED,
    skipVotes: (room.votes || []).length
  };
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);
    try {
      // Private admin API: only the dedicated Telegram bot Worker knows WORKER_SECRET.
      if (url.pathname.startsWith("/api/admin/")) {
        const supplied = request.headers.get("X-Worker-Secret") || "";
        if (!env.WORKER_SECRET || supplied !== env.WORKER_SECRET) {
          return json({ error: "Unauthorized" }, 401);
        }

        if (request.method === "GET" && url.pathname === "/api/admin/users") {
          const { data } = await readDatabase(env);
          return json({
            ok: true,
            users: (data.users || []).map(user => ({
              username: user.username,
              role: user.role || "member",
              createdAt: user.createdAt || null
            }))
          });
        }

        if (request.method === "POST" && url.pathname === "/api/admin/role") {
          const body = await request.json();
          const username = cleanUsername(body.username);
          const role = String(body.role || "").toLowerCase();
          if (!username || !["member", "developer"].includes(role)) {
            return json({ error: "Username atau role tidak valid." }, 400);
          }
          const result = await mutate(env, db => {
            db.users = db.users || [];
            const user = db.users.find(item =>
              String(item.username || "").toLowerCase() === username.toLowerCase()
            );
            if (!user) throw new Error("USER_NOT_FOUND");
            user.role = role;
            user.roleUpdatedAt = new Date().toISOString();
            return { username: user.username, role: user.role };
          });
          return json({ ok: true, user: result.result });
        }
      }

      if (request.method === "POST" && url.pathname === "/api/profile") {
        const body = await request.json();
        const username = cleanUsername(body.username);
        const avatarData = typeof body.avatarData === "string" ? body.avatarData : "";
        const hasAvatar = Object.prototype.hasOwnProperty.call(body, "avatarData");
        const hasDisplayName = Object.prototype.hasOwnProperty.call(body, "displayName");
        const hasStyle = Object.prototype.hasOwnProperty.call(body, "borderColor") || Object.prototype.hasOwnProperty.call(body, "checkColor");
        if (!username) return json({ error: "Username tidak valid." }, 400);
        const validImagePrefix = ["data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,"].some(prefix => avatarData.startsWith(prefix));
        const imagePayload = avatarData.split(",")[1] || "";
        if (hasAvatar && (!validImagePrefix || !/^[A-Za-z0-9+/=]+$/.test(imagePayload) || avatarData.length > 18000)) {
          return json({ error: "Foto tidak valid atau terlalu besar setelah kompresi." }, 400);
        }
        if (hasDisplayName && (typeof body.displayName !== "string" || body.displayName.trim().length < 1 || body.displayName.trim().length > 32)) {
          return json({ error: "Display name harus 1–32 karakter." }, 400);
        }
        if (hasStyle && (!BORDER_COLORS.includes(String(body.borderColor || "blue")) || !CHECK_COLORS.includes(String(body.checkColor || "blue")))) {
          return json({ error: "Pilihan border atau centang tidak valid." }, 400);
        }
        const result = await mutate(env, db => {
          db.users = db.users || [];
          const user = db.users.find(item => String(item.username || "").toLowerCase() === username.toLowerCase());
          if (!user) throw new Error("USER_NOT_FOUND");
          if (hasAvatar) { user.avatar = avatarData; user.avatarUpdatedAt = new Date().toISOString(); }
          if (hasDisplayName) user.displayName = cleanDisplayName(body.displayName, user.username);
          if (hasStyle) {
            if (user.role !== "developer") throw new Error("DEVELOPER_ONLY");
            user.borderColor = String(body.borderColor || "blue");
            user.checkColor = String(body.checkColor || "blue");
          }
          user.profileUpdatedAt = new Date().toISOString();
          return { username: user.username, displayName: user.displayName || user.username, role: user.role || "member", borderColor: user.borderColor || "blue", checkColor: user.checkColor || "blue" };
        });
        return json({ ok: true, user: result.result });
      }

      if (request.method === "GET" && url.pathname === "/api/state") {
        const { data } = await readDatabase(env);
        return json({ users: data.users || [], messages: (data.messages || []).slice(-150) });
      }

      if (request.method === "POST" && url.pathname === "/api/users") {
        const body = await request.json();
        const username = cleanUsername(body.username);
        if (!username) return json({ error: "Username tidak valid." }, 400);
        const result = await mutate(env, db => {
          db.users = db.users || [];
          if (!db.users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
            db.users.push({ username, displayName: username, role: "member", borderColor: "blue", checkColor: "blue", createdAt: new Date().toISOString() });
          }
        });
        return json({ ok: true, users: result.data.users });
      }

      if (request.method === "POST" && url.pathname === "/api/messages") {
        const body = await request.json();
        const username = cleanUsername(body.username);
        const message = typeof body.text === "string" ? body.text.trim() : "";
        if (!username || !message || message.length > 500) return json({ error: "Username atau pesan tidak valid." }, 400);
        const result = await mutate(env, db => {
          db.users = db.users || [];
          db.messages = db.messages || [];
          if (!db.users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
            db.users.push({ username, createdAt: new Date().toISOString() });
          }
          db.messages.push({ username, text: message, createdAt: new Date().toISOString() });
          db.messages = db.messages.slice(-MAX_MESSAGES);
        });
        const messages = result.data.messages;
        return json({ ok: true, message: messages[messages.length - 1] });
      }


      if (url.pathname === "/api/private" && request.method === "GET") {
        const username = cleanUsername(url.searchParams.get("username"));
        if (!username) return json({ error: "Username tidak valid." }, 400);
        const { data } = await readDatabase(env);
        const key = username.toLowerCase();
        const contacts = (data.friendships || []).filter(item => item.users.includes(key)).map(item => {
          const other = item.users.find(name => name !== key);
          const user = (data.users || []).find(u => String(u.username).toLowerCase() === other);
          return { username: user ? user.username : other, displayName: user && user.displayName || (user ? user.username : other) };
        });
        const incoming = (data.friendRequests || []).filter(item => String(item.to).toLowerCase() === key && item.status === "pending");
        const outgoing = (data.friendRequests || []).filter(item => String(item.from).toLowerCase() === key && item.status === "pending");
        const pendingTargets = outgoing.map(item => String(item.to).toLowerCase());
        const members = (data.users || [])
          .filter(user => String(user.username).toLowerCase() !== key)
          .map(user => ({
            username: user.username,
            displayName: user.displayName || user.username,
            isFriend: (data.friendships || []).some(item => Array.isArray(item.users) && item.users.map(String).map(name => name.toLowerCase()).includes(key) && item.users.map(String).map(name => name.toLowerCase()).includes(String(user.username).toLowerCase())),
            requestSent: pendingTargets.includes(String(user.username).toLowerCase())
          }));
        return json({ ok: true, contacts, incoming, outgoing, members });
      }
      if (url.pathname === "/api/private/messages" && request.method === "GET") {
        const username = cleanUsername(url.searchParams.get("username"));
        const withUser = cleanUsername(url.searchParams.get("with"));
        if (!username || !withUser || username.toLowerCase() === withUser.toLowerCase()) return json({ error: "Username tidak valid." }, 400);
        const pair = [username.toLowerCase(), withUser.toLowerCase()].sort();
        const { data } = await readDatabase(env);
        const allowed = (data.friendships || []).some(item => item.users.slice().sort().join("|") === pair.join("|"));
        if (!allowed) return json({ error: "Kalian belum berteman." }, 403);
        const messages = (data.privateMessages || []).filter(item => [item.from.toLowerCase(), item.to.toLowerCase()].sort().join("|") === pair.join("|")).slice(-100);
        return json({ ok: true, messages });
      }
      if (url.pathname === "/api/private" && request.method === "POST") {
        const body = await request.json();
        const username = cleanUsername(body.username), target = cleanUsername(body.target), action = String(body.action || "");
        if (!username || !target || username.toLowerCase() === target.toLowerCase()) return json({ error: "Username tujuan tidak valid." }, 400);
        const result = await mutate(env, db => {
          db.users = db.users || []; db.friendships = db.friendships || [];
          db.friendRequests = db.friendRequests || []; db.privateMessages = db.privateMessages || [];
          const sender = db.users.find(u => String(u.username).toLowerCase() === username.toLowerCase());
          const recipient = db.users.find(u => String(u.username).toLowerCase() === target.toLowerCase());
          if (!sender || !recipient) throw new Error("USER_NOT_FOUND");
          const pair = [username.toLowerCase(), target.toLowerCase()].sort();
          const isFriend = () => db.friendships.some(item => item.users.slice().sort().join("|") === pair.join("|"));
          if (action === "request") {
            if (isFriend()) throw new Error("ALREADY_FRIENDS");
            const existing = db.friendRequests.find(item => item.status === "pending" && item.from.toLowerCase() === username.toLowerCase() && item.to.toLowerCase() === target.toLowerCase());
            if (existing) throw new Error("REQUEST_EXISTS");
            const reverse = db.friendRequests.find(item => item.status === "pending" && item.from.toLowerCase() === target.toLowerCase() && item.to.toLowerCase() === username.toLowerCase());
            if (reverse) { reverse.status = "accepted"; db.friendships.push({ users: pair, createdAt: new Date().toISOString() }); return { accepted: true }; }
            db.friendRequests.push({ from: sender.username, to: recipient.username, status: "pending", createdAt: new Date().toISOString() });
            db.friendRequests = db.friendRequests.slice(-300); return { requested: true };
          }
          if (action === "accept") {
            const req = db.friendRequests.find(item => item.status === "pending" && item.from.toLowerCase() === target.toLowerCase() && item.to.toLowerCase() === username.toLowerCase());
            if (!req) throw new Error("REQUEST_NOT_FOUND");
            req.status = "accepted"; db.friendships.push({ users: pair, createdAt: new Date().toISOString() }); return { accepted: true };
          }
          if (action === "send") {
            if (!isFriend()) throw new Error("NOT_FRIENDS");
            const message = typeof body.text === "string" ? body.text.trim() : "";
            if (!message || message.length > 1000) throw new Error("MESSAGE_INVALID");
            const item = { from: sender.username, to: recipient.username, text: message, createdAt: new Date().toISOString() };
            db.privateMessages.push(item); db.privateMessages = db.privateMessages.slice(-200); return item;
          }
          throw new Error("ACTION_INVALID");
        });
        return json({ ok: true, result: result.result });
      }
      if (url.pathname === "/api/stories" && request.method === "GET") {
        const { data } = await readDatabase(env), now = Date.now();
        return json({ ok: true, stories: (data.stories || []).filter(item => new Date(item.expiresAt).getTime() > now).slice(-100) });
      }
      if (url.pathname === "/api/stories" && request.method === "POST") {
        const body = await request.json(), username = cleanUsername(body.username);
        const text = typeof body.text === "string" ? body.text.trim().slice(0, 500) : "";
        const mediaData = typeof body.mediaData === "string" ? body.mediaData : "";
        const mediaType = String(body.mediaType || "");
        if (!username || (!text && !mediaData)) return json({ error: "Isi story atau pilih media terlebih dahulu." }, 400);
        if (mediaData && (!new RegExp("^data:(image/(jpeg|png|webp)|video/mp4);base64,[A-Za-z0-9+/=]+$").test(mediaData) || mediaData.length > 260000)) return json({ error: "Media terlalu besar atau format tidak didukung. Maksimal sekitar 180 KB." }, 400);
        if (mediaData && !["image/jpeg","image/png","image/webp","video/mp4"].includes(mediaType)) return json({ error: "Format media tidak didukung." }, 400);
        const result = await mutate(env, db => {
          db.users = db.users || [];
          if (!db.users.some(u => String(u.username).toLowerCase() === username.toLowerCase())) throw new Error("USER_NOT_FOUND");
          db.stories = (db.stories || []).filter(item => new Date(item.expiresAt).getTime() > Date.now());
          const story = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), username, text, mediaData, mediaType, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString() };
          db.stories.push(story); db.stories = db.stories.slice(-12); return story;
        });
        return json({ ok: true, story: result.result });
      }

      if (url.pathname === "/api/rooms" && request.method === "GET") {
        const code = cleanCode(url.searchParams.get("code"));
        const { data } = await readDatabase(env);
        if (!code) {
          const now = Date.now();
          const needsCleanup = (data.rooms || []).some(room => pruneRoom(room, now));
          if (needsCleanup) {
            await mutate(env, db => { (db.rooms || []).forEach(room => pruneRoom(room, now)); });
            const refreshed = await readDatabase(env);
            data.rooms = refreshed.data.rooms || [];
          }
          return json({ ok: true, rooms: (data.rooms || []).filter(room => !room.closedAt && Date.now() - new Date(room.createdAt || 0).getTime() < 86400000).slice(-50).map(roomSnapshot) });
        }
        const room = findRoom(data, code);
        if (!room) return json({ error: "Room tidak ditemukan." }, 404);
        const roomChanged = pruneRoom(room);
        if (roomChanged) {
          await mutate(env, db => { const target = findRoom(db, code); if (target) pruneRoom(target); });
        }
        if (room.closedAt) return json({ error: "Room sudah ditutup karena semua anggota keluar atau offline." }, 410);
        return json({ ok: true, room: roomSnapshot(room) });
      }

      if (url.pathname === "/api/rooms/chat" && request.method === "GET") {
        const code = cleanCode(url.searchParams.get("code"));
        if (!code) return json({ error: "Kode room tidak valid." }, 400);
        const { data } = await readDatabase(env);
        const room = findRoom(data, code);
        if (!room) return json({ error: "Room tidak ditemukan." }, 404);
        return json({ ok: true, messages: (room.chat || []).slice(-100) });
      }

      if (url.pathname === "/api/rooms" && request.method === "POST") {
        const body = await request.json();
        const username = cleanUsername(body.username);
        const action = body.action;
        if (!username) return json({ error: "Username tidak valid." }, 400);

        const result = await mutate(env, db => {
          db.rooms = db.rooms || [];
          if (action === "create") {
            let code = "";
            for (let i = 0; i < 12; i++) {
              code = Math.random().toString(36).slice(2, 8).toUpperCase();
              if (!findRoom(db, code)) break;
            }
            const room = {
              code, host: username, members: [username],
              memberSeen: { [username.toLowerCase()]: Date.now() },
              videoId: "", title: "", position: 0, playing: false,
              updatedAt: Date.now(), votes: [], createdAt: new Date().toISOString()
            };
            db.rooms.push(room);
            db.rooms = db.rooms.slice(-100);
            return room;
          }

          const code = cleanCode(body.code);
          const room = findRoom(db, code);
          if (!room) throw new Error("ROOM_NOT_FOUND");

          room.members = room.members || [];
          room.votes = room.votes || [];
          room.memberSeen = room.memberSeen || {};
          pruneRoom(room);
          if (room.closedAt) throw new Error("ROOM_CLOSED");

          if (action === "join") {
            if (!room.members.some(name => name.toLowerCase() === username.toLowerCase())) room.members.push(username);
            room.memberSeen[username.toLowerCase()] = Date.now();
            return room;
          }
          if (action === "heartbeat") {
            if (!room.members.some(name => name.toLowerCase() === username.toLowerCase())) throw new Error("NOT_ROOM_MEMBER");
            room.memberSeen[username.toLowerCase()] = Date.now();
            return room;
          }
          if (action === "leave") {
            room.members = room.members.filter(name => name.toLowerCase() !== username.toLowerCase());
            delete room.memberSeen[username.toLowerCase()];
            room.votes = room.votes.filter(name => name.toLowerCase() !== username.toLowerCase());
            if (!room.members.length) closeRoom(room);
            else if (room.host.toLowerCase() === username.toLowerCase()) room.host = room.members[0];
            return room;
          }
          if (!room.members.some(name => name.toLowerCase() === username.toLowerCase())) throw new Error("NOT_ROOM_MEMBER");
          room.memberSeen[username.toLowerCase()] = Date.now();

          if (action === "play") {
            if (room.host.toLowerCase() !== username.toLowerCase()) throw new Error("HOST_ONLY");
            const videoId = typeof body.videoId === "string" ? body.videoId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 20) : "";
            if (!videoId) throw new Error("VIDEO_INVALID");
            room.videoId = videoId;
            room.title = String(body.title || "YouTube video").slice(0, 180);
            room.position = 0;
            room.playing = true;
            room.updatedAt = Date.now();
            room.startedAt = Date.now();
            room.votes = [];
            return room;
          }

          if (action === "sync") {
            if (room.host.toLowerCase() !== username.toLowerCase()) throw new Error("HOST_ONLY");
            room.position = Math.max(0, Math.min(86400, Number(body.position) || 0));
            room.playing = Boolean(body.playing);
            room.updatedAt = Date.now();
            return room;
          }

          if (action === "chat") {
            const message = typeof body.text === "string" ? body.text.trim() : "";
            if (!message || message.length > 500) throw new Error("MESSAGE_INVALID");
            room.chat = room.chat || [];
            room.chat.push({ username, text: message, createdAt: new Date().toISOString() });
            room.chat = room.chat.slice(-100);
            return room;
          }

          if (action === "vote") {
            if (!room.videoId) throw new Error("NO_VIDEO");
            if (!room.votes.some(name => name.toLowerCase() === username.toLowerCase())) room.votes.push(username);
            if (room.votes.length >= SKIP_VOTES_REQUIRED) {
              room.videoId = "";
              room.title = "";
              room.position = 0;
              room.playing = false;
              room.updatedAt = Date.now();
              room.votes = [];
              room.lastSkippedAt = new Date().toISOString();
              return { room, skipped: true };
            }
            return { room, skipped: false };
          }

          throw new Error("ACTION_INVALID");
        });

        const value = result.result && result.result.room ? result.result.room : result.result;
        const skipped = Boolean(result.result && result.result.skipped);
        return json({ ok: true, skipped, room: roomSnapshot(value || findRoom(result.data, cleanCode(body.code))) });
      }

      return json({ error: "Not found" }, 404);
    } catch (error) {
      const message = String(error.message || error);
      const status = message === "ROOM_NOT_FOUND" || message === "USER_NOT_FOUND" ? 404 :
        message === "NOT_ROOM_MEMBER" || message === "HOST_ONLY" || message === "DEVELOPER_ONLY" ? 403 :
        message === "VIDEO_INVALID" || message === "NO_VIDEO" || message === "MESSAGE_INVALID" || message === "ACTION_INVALID" ? 400 :
        message === "ROOM_CLOSED" ? 410 : message === "ALREADY_FRIENDS" || message === "REQUEST_EXISTS" || message === "MESSAGE_INVALID" || message === "ACTION_INVALID" ? 400 : message === "REQUEST_NOT_FOUND" || message === "USER_NOT_FOUND" ? 404 : message === "NOT_FRIENDS" ? 403 : 500;
      return json({ error: message === "ROOM_NOT_FOUND" ? "Room tidak ditemukan." :
        message === "USER_NOT_FOUND" ? "Pengguna tidak ditemukan." :
        message === "NOT_ROOM_MEMBER" ? "Gabung room dulu." :
        message === "HOST_ONLY" ? "Hanya host yang bisa mengatur video." :
        message === "DEVELOPER_ONLY" ? "Pengaturan border dan centang hanya untuk developer." :
        message === "ROOM_CLOSED" ? "Room sudah ditutup." :
        message === "ALREADY_FRIENDS" ? "Kalian sudah berteman." :
        message === "REQUEST_EXISTS" ? "Permintaan sudah dikirim." :
        message === "REQUEST_NOT_FOUND" ? "Permintaan teman tidak ditemukan." :
        message === "NOT_FRIENDS" ? "Tambahkan sebagai teman sebelum mengirim pesan." :
        message === "VIDEO_INVALID" ? "Video tidak valid." :
        message === "NO_VIDEO" ? "Belum ada video di room." :
        message === "MESSAGE_INVALID" ? "Pesan kosong atau terlalu panjang." :
        message === "ACTION_INVALID" ? "Aksi tidak valid." : "Server error",
        detail: env.DEBUG === "true" ? message : undefined }, status);
    }
  }
};