/**
 * GNOME Nepal Discord Bot - JSON Store
 * ====================================
 * Small file-backed storage for moderation cases, suggestions, tickets,
 * GitHub links and feed state. One JSON file per collection in DATA_DIR
 * (default ./data). In Docker/CapRover, mount a persistent volume at that
 * path or the data is lost on every redeploy.
 *
 * Writes go to a temporary file first and are then renamed, so a crash never
 * leaves a half written file. All access is synchronous: the bot is a single
 * process and the files are small.
 */
const fs = require('fs');
const path = require('path');

class JsonStore {
  /**
   * @param {string} file - absolute path of the JSON file
   * @param {object} defaults - initial content when the file does not exist
   */
  constructor(file, defaults = {}) {
    this.file = file;
    this.defaults = defaults;
    this.data = null;
  }

  read() {
    if (this.data) return this.data;
    try {
      this.data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.error(`[ERROR] Could not read ${this.file}: ${error.message}`);
      }
      this.data = structuredClone(this.defaults);
    }
    return this.data;
  }

  write() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.file);
  }

  /** Change the data with `fn(data)` and save. Returns what `fn` returns. */
  update(fn) {
    const data = this.read();
    const result = fn(data);
    this.write();
    return result;
  }
}

const stores = new Map();

/** Get the shared store for a collection name, e.g. openStore('cases'). */
function openStore(name, defaults = {}, dir) {
  const dataDir = dir || require('./config-global').DATA_DIR;
  const file = path.join(dataDir, `${name}.json`);
  if (!stores.has(file)) stores.set(file, new JsonStore(file, defaults));
  return stores.get(file);
}

module.exports = { JsonStore, openStore };
