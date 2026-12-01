import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

/**
 * Helper libraries for use_figma, kept as files instead of in figma.clientStorage: they can be
 * edited and versioned like any code, have no 5 MB storage cap, and are not limited by the 50,000
 * characters of one tool call (they travel to the plugin over the bridge WebSocket).
 *
 * One file per library. The name is the file name without its extension, with characters that file
 * names cannot hold percent-encoded (":" as %3A), so a library keeps the clientStorage key it had.
 *   .json             parsed, served as the value
 *   .js .txt .svg .md served as a string, exactly as stored in clientStorage before
 */

const TEXT_EXTENSIONS = ['.js', '.txt', '.svg', '.md'];
const EXTENSIONS = ['.json', ...TEXT_EXTENSIONS];
/** Total size of the libraries sent with one call. */
const MAX_TOTAL_BYTES = 32 * 1024 * 1024;

export interface LibEntry {
  name: string;
  file: string;
  bytes: number;
}

export function libFileName(name: string, ext: string): string {
  return encodeURIComponent(name).replace(/\*/g, '%2A') + ext;
}

function nameOf(file: string): string | undefined {
  const ext = path.extname(file).toLowerCase();
  if (!EXTENSIONS.includes(ext)) return undefined;
  try {
    return decodeURIComponent(path.basename(file, path.extname(file)));
  } catch {
    return undefined;
  }
}

function matcher(pattern: string): (name: string) => boolean {
  if (!pattern.includes('*')) return (name) => name === pattern;
  const re = new RegExp(`^${pattern.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  return (name) => re.test(name);
}

export class LibStore {
  constructor(readonly dir: string) {}

  /** Every library in the folder, sorted by name. A missing folder is an empty list. */
  async list(): Promise<LibEntry[]> {
    let files: string[];
    try {
      files = await readdir(this.dir);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw err;
    }
    const byName = new Map<string, LibEntry>();
    for (const file of files.sort()) {
      const name = nameOf(file);
      if (name === undefined) continue;
      const full = path.join(this.dir, file);
      const info = await stat(full).catch(() => undefined);
      if (!info?.isFile()) continue;
      // .json wins over text when both exist, matching EXTENSIONS order.
      const prev = byName.get(name);
      if (prev && EXTENSIONS.indexOf(path.extname(prev.file).toLowerCase()) <= EXTENSIONS.indexOf(path.extname(file).toLowerCase())) continue;
      byName.set(name, { name, file: full, bytes: info.size });
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Load the libraries named by `patterns` (exact names, or with * wildcards such as "app_*"), in
   * the order given. Throws when a pattern matches nothing, listing what the folder has.
   */
  async load(patterns: string[]): Promise<Record<string, unknown>> {
    const all = await this.list();
    const picked: LibEntry[] = [];
    const missing: string[] = [];
    for (const pattern of patterns) {
      const hits = all.filter((e) => matcher(pattern)(e.name));
      if (!hits.length) missing.push(pattern);
      for (const hit of hits) if (!picked.includes(hit)) picked.push(hit);
    }
    if (missing.length) {
      const have = all.length ? `It has: ${all.map((e) => e.name).slice(0, 60).join(', ')}${all.length > 60 ? ', …' : ''}.` : 'It is empty.';
      throw new Error(`No helper library matches ${missing.map((m) => `"${m}"`).join(', ')} in ${this.dir}. ${have}`);
    }
    const total = picked.reduce((sum, e) => sum + e.bytes, 0);
    if (total > MAX_TOTAL_BYTES) {
      throw new Error(`The libraries requested add up to ${(total / 1048576).toFixed(1)} MB; one call can send at most ${MAX_TOTAL_BYTES / 1048576} MB. Request fewer.`);
    }
    const out: Record<string, unknown> = {};
    for (const e of picked) {
      const raw = await readFile(e.file, 'utf8');
      if (path.extname(e.file).toLowerCase() === '.json') {
        try {
          out[e.name] = JSON.parse(raw);
        } catch (err) {
          throw new Error(`Helper library ${e.file} is not valid JSON: ${(err as Error).message}`);
        }
      } else {
        out[e.name] = raw;
      }
    }
    return out;
  }
}
