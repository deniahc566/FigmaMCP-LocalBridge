// Copy what earlier sessions stored in the plugin's figma.clientStorage into the helper library
// folder, so use_figma can load it with `libs` (see HUONG-DAN.md, section 6.4). Read-only: nothing
// in Figma or clientStorage is changed or deleted.
// Chép các thư viện đã lưu trong figma.clientStorage ra thư mục thư viện để use_figma nạp bằng `libs`.
//
// Usage (from the repository root, after `npm run build`, with the plugin open in any file):
//   node scripts/export-client-storage.mjs --file <FILE_KEY> [--dir <folder>] [--match "app_*"] [--force] [--dry-run]
//
// --dir defaults to FIGMA_LIB_DIR, else ~/.figma-mcp/libs. Existing files are kept unless --force.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { libFileName } from '../dist/libs.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const fileKey = opt('--file');
const dir = opt('--dir') ?? process.env.FIGMA_LIB_DIR ?? path.join(os.homedir(), '.figma-mcp', 'libs');
const match = opt('--match');
const force = argv.includes('--force');
const dryRun = argv.includes('--dry-run');
if (!fileKey) {
  console.error('Pass --file <FILE_KEY>: the key of a file the Figma MCP Bridge plugin is open in.');
  process.exit(2);
}
const prefix = process.env.FIGMA_TOOL_PREFIX ?? 'figma_local_';
const wanted = match ? new RegExp(`^${match.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`) : null;
/** Characters per read; JSON escaping can roughly double them, and results are cut at 100,000. */
const CHUNK = 30_000;

const envFile = path.join(root, '.env');
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [...(fs.existsSync(envFile) ? [`--env-file=${envFile}`] : []), path.join(root, 'dist', 'index.js')],
  stderr: 'pipe',
});
const client = new Client({ name: 'figma-local-export', version: '1.0.0' });
await client.connect(transport);

async function run(code, description) {
  const res = await client.callTool({ name: prefix + 'use_figma', arguments: { fileKey, code, description } });
  const body = res.content.find((c) => c.type === 'text')?.text ?? '';
  if (res.isError) throw new Error(body);
  return JSON.parse(body);
}

/** .json for values, .svg / .txt / .js for strings by what they look like. */
function extensionFor(kind, sample) {
  if (kind === 'json') return '.json';
  const head = sample.trimStart();
  if (head.startsWith('<svg') || head.startsWith('<?xml')) return '.svg';
  return /=>|\bfunction\b|\breturn\b|\bconst\b|\blet\b|\bawait\b/.test(sample) ? '.js' : '.txt';
}

try {
  const keys = JSON.parse(
    await run(
      `const out = [];
for (const k of await figma.clientStorage.keysAsync()) {
  const v = await figma.clientStorage.getAsync(k);
  const s = typeof v === 'string' ? v : JSON.stringify(v === undefined ? null : v);
  out.push([k, typeof v === 'string' ? 'string' : 'json', s.length]);
}
return JSON.stringify(out);`,
      'List clientStorage keys and sizes (read-only)',
    ),
  );
  if (!dryRun) fs.mkdirSync(dir, { recursive: true });
  let written = 0;
  let skipped = 0;
  for (const [key, kind, length] of keys) {
    if (wanted && !wanted.test(key)) continue;
    const existing = ['.json', '.js', '.txt', '.svg', '.md'].map((e) => path.join(dir, libFileName(key, e))).find((f) => fs.existsSync(f));
    if (existing && !force) {
      console.log(`skip   ${key} (already in ${path.basename(existing)})`);
      skipped++;
      continue;
    }
    let text = '';
    for (let at = 0; at < length; at += CHUNK) {
      text += await run(
        `const v = await figma.clientStorage.getAsync(${JSON.stringify(key)});
const s = typeof v === 'string' ? v : JSON.stringify(v === undefined ? null : v);
return s.slice(${at}, ${at + CHUNK});`,
        `Read clientStorage "${key}" (read-only)`,
      );
    }
    if (text.length !== length) throw new Error(`${key}: read ${text.length} of ${length} characters`);
    const file = path.join(dir, libFileName(key, extensionFor(kind, text.slice(0, 4000))));
    if (existing && existing !== file && !dryRun) fs.rmSync(existing);
    if (!dryRun) fs.writeFileSync(file, text, 'utf8');
    console.log(`${dryRun ? 'would ' : ''}write ${key} -> ${path.basename(file)} (${length} chars)`);
    written++;
  }
  console.log(`\n${dryRun ? 'Would write' : 'Wrote'} ${written} file(s) to ${dir}; skipped ${skipped} that already exist (use --force to overwrite).`);
} finally {
  await client.close();
}
