import fs from "node:fs";
import path from "node:path";

const fresh = () => ({
  users: {},
  groups: {},
  settings: { mode: "public", prefix: null, notifications: true },
  stats: { messages: 0, commands: 0, startedAt: Date.now() }
});

export class Database {
  constructor(file) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(fresh(), null, 2));
    try {
      this.data = { ...fresh(), ...JSON.parse(fs.readFileSync(file, "utf8")) };
    } catch {
      const backup = file + ".corrupt-" + Date.now();
      fs.copyFileSync(file, backup);
      this.data = fresh();
      this.save();
    }
  }

  user(jid) {
    if (!this.data.users[jid]) {
      this.data.users[jid] = { points: 0, exp: 0, level: 1, lastDaily: null, joinedAt: Date.now() };
    }
    return this.data.users[jid];
  }

  group(jid) {
    if (!this.data.groups[jid]) {
      this.data.groups[jid] = { welcome: false, antiLink: false, muted: false };
    }
    return this.data.groups[jid];
  }

  get setting(key) { return this.data.settings[key]; }
  setSetting(key, value) { this.data.settings[key] = value; this.save(); }

  save() {
    const temp = this.file + ".tmp";
    fs.writeFileSync(temp, JSON.stringify(this.data, null, 2));
    fs.renameSync(temp, this.file);
  }
}
