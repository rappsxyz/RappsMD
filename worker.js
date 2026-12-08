const GH_OWNER = "rappsxyz";
const GH_REPO = "RappsMD-Database";
const GH_BRANCH = "main";
const DB_PATH = "database.json";
const MAX_MESSAGES = 500;
const SKIP_VOTES_REQUIRED = 10;

const cors = {
  "Access-Control-Allow-Origin": "https://rappsxyz.github.io",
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
  if (res.status === 404) return { sha: null, data: { users: [], messages: [], rooms: [] } };
  if (!res.ok) throw new Error("GitHub read failed: " + res.status + " " + await res.text());
  const file = await res.json();
  const raw = atob(file.content.replace(/\n/g, ""));
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  const data = JSON.parse(new TextDecoder().decode(bytes));
  data.users = data.users || [];
  data.messages = data.messages || [];
  data.rooms = data.rooms || [];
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
        if (!username) return json({ error: "Username tidak valid." }, 400);
        if (!/^data:image\\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatarData) || avatarData.length > 18000) {
          return json({ error: "Foto tidak valid atau terlalu besar setelah kompresi." }, 400);
        }
        const result = await mutate(env, db => {
          db.users = db.users || [];
          const user = db.users.find(item =>
            String(item.username || "").toLowerCase() === username.toLowerCase()
          );
          if (!user) throw new Error("USER_NOT_FOUND");
          user.avatar = avatarData;
          user.avatarUpdatedAt = new Date().toISOString();
          return { username: user.username };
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
            db.users.push({ username, role: "member", createdAt: new Date().toISOString() });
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

      if (url.pathname === "/api/rooms" && request.method === "GET") {
        const code = cleanCode(url.searchParams.get("code"));
        const { data } = await readDatabase(env);
        if (!code) return json({ ok: true, rooms: (data.rooms || []).filter(room => Date.now() - new Date(room.createdAt || 0).getTime() < 86400000).slice(-50).map(roomSnapshot) });
        const room = findRoom(data, code);
        if (!room) return json({ error: "Room tidak ditemukan." }, 404);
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
              code, host: username, members: [username], videoId: "", title: "",
              position: 0, playing: false, updatedAt: Date.now(), votes: [],
              createdAt: new Date().toISOString()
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

          if (action === "join") {
            if (!room.members.some(name => name.toLowerCase() === username.toLowerCase())) room.members.push(username);
            return room;
          }

          if (!room.members.some(name => name.toLowerCase() === username.toLowerCase())) throw new Error("NOT_ROOM_MEMBER");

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
        message === "NOT_ROOM_MEMBER" || message === "HOST_ONLY" ? 403 :
        message === "VIDEO_INVALID" || message === "NO_VIDEO" || message === "MESSAGE_INVALID" || message === "ACTION_INVALID" ? 400 : 500;
      return json({ error: message === "ROOM_NOT_FOUND" ? "Room tidak ditemukan." :
        message === "USER_NOT_FOUND" ? "Pengguna tidak ditemukan." :
        message === "NOT_ROOM_MEMBER" ? "Gabung room dulu." :
        message === "HOST_ONLY" ? "Hanya host yang bisa mengatur video." :
        message === "VIDEO_INVALID" ? "Video tidak valid." :
        message === "NO_VIDEO" ? "Belum ada video di room." :
        message === "MESSAGE_INVALID" ? "Pesan kosong atau terlalu panjang." :
        message === "ACTION_INVALID" ? "Aksi tidak valid." : "Server error",
        detail: env.DEBUG === "true" ? message : undefined }, status);
    }
  }
};