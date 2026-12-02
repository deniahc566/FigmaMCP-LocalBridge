// End-to-end: the real server over stdio, a mock Figma REST API, and the real plugin/code.js
// running against a mocked `figma` global, relayed over the bridge WebSocket like plugin/ui.html does.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import WebSocket from 'ws';

const FILE_KEY = 'TESTFILEKEY1234567890ab';
/** A second open file, for batches that span files. */
const FILE_KEY_2 = 'SECONDFILEKEY1234567890';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const BRIDGE_PORT = 38900 + Math.floor(Math.random() * 90);
const fixture = JSON.parse(readFileSync(new URL('./fixtures/card.json', import.meta.url), 'utf8'));
const entry = fixture.nodes['1:2'];
const root = fileURLToPath(new URL('..', import.meta.url));
const assetDir = path.join(os.tmpdir(), `figma-mcp-e2e-${process.pid}`);
const secretDir = path.join(os.tmpdir(), `figma-mcp-e2e-secret-${process.pid}`);
const libDir = path.join(os.tmpdir(), `figma-mcp-e2e-libs-${process.pid}`);
const uploadDir = path.join(os.tmpdir(), `figma-mcp-e2e-upload-${process.pid}`);
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24"/></svg>';

let api;
let apiBase;
let client;
/** A second server instance that finds the bridge port taken and relays through the first. */
let relay;
let plugin;

/** Paths the mock REST API has served, so tests can assert which reads skipped REST. */
const requests = [];
const fileReads = () => requests.filter((p) => p.startsWith(`/v1/files/${FILE_KEY}`) || p.startsWith(`/v1/images/${FILE_KEY}`)).filter((p) => !p.endsWith('/dev_resources'));

function startApi() {
  const srv = createServer((req, res) => {
    const url = new URL(req.url, 'http://mock');
    const p = url.pathname;
    requests.push(p);
    const send = (status, body, type = 'application/json') => {
      res.writeHead(status, { 'content-type': type });
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    if (p.startsWith('/cdn/')) {
      if (p.endsWith('.jpg')) return send(200, JPEG, 'image/jpeg');
      if (p.endsWith('.svg')) return send(200, '<svg xmlns="http://www.w3.org/2000/svg"/>', 'image/svg+xml');
      return send(200, PNG, 'image/png');
    }
    if (req.headers['x-figma-token'] !== 'test-token') return send(403, { status: 403, err: 'Invalid token' });
    if (p === '/v1/me') return send(200, { id: 'u1', email: 'dev@example.com', handle: 'Dev', img_url: '' });
    if (p === `/v1/files/${FILE_KEY}/nodes`) {
      const nodes = {};
      for (const id of url.searchParams.get('ids').split(',')) nodes[id] = fixture.nodes[id] ?? null;
      return send(200, { ...fixture, nodes });
    }
    if (p === `/v1/files/${FILE_KEY}`) {
      return send(200, {
        name: 'Shop UI',
        lastModified: fixture.lastModified,
        editorType: 'figma',
        document: {
          id: '0:0',
          name: 'Document',
          type: 'DOCUMENT',
          children: [
            { id: '0:1', name: 'Page 1', type: 'CANVAS', children: [entry.document] },
            { id: '5:0', name: 'Components', type: 'CANVAS', children: [] },
          ],
        },
        components: entry.components,
        componentSets: entry.componentSets,
        styles: entry.styles,
      });
    }
    if (p === `/v1/images/${FILE_KEY}`) {
      const fmt = url.searchParams.get('format') ?? 'png';
      const images = {};
      for (const id of url.searchParams.get('ids').split(',')) images[id] = `${apiBase}/cdn/${encodeURIComponent(id)}.${fmt}`;
      return send(200, { err: null, images });
    }
    if (p === `/v1/files/${FILE_KEY}/images`) return send(200, { error: false, status: 200, meta: { images: { abc123: `${apiBase}/cdn/photo.jpg` } } });
    if (p === `/v1/files/${FILE_KEY}/variables/local`) return send(403, { status: 403, err: 'Limited to Enterprise plans' });
    if (p === `/v1/files/${FILE_KEY}/dev_resources`) {
      return send(200, { dev_resources: [{ id: 'd1', name: 'Button.tsx', url: 'https://github.com/acme/ui/Button.tsx', file_key: FILE_KEY, node_id: '10:0' }] });
    }
    const published = p.match(/^\/v1\/files\/[^/]+\/(components|component_sets|styles)$/);
    if (published) return send(200, { meta: { [published[1]]: [] } });
    send(404, { status: 404, err: `no mock for ${p}` });
  });
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve(srv)));
}

/**
 * Run plugin/code.js with a mocked figma global and relay it to the bridge like ui.html. `transform`
 * edits the plugin source first (e.g. to play an older build). Each call is one more open file;
 * `file` picks its key and name.
 */
async function startFakePlugin(port = BRIDGE_PORT, transform = (code) => code, file = { key: FILE_KEY, name: 'Shop UI' }) {
  const src = transform(readFileSync(new URL('../plugin/code.js', import.meta.url), 'utf8'));
  let toUi = () => {};
  const vars = {
    'VariableID:1:5': { name: 'Surface/Default', resolvedType: 'COLOR', value: { r: 1, g: 1, b: 1, a: 1 } },
    'VariableID:1:6': { name: 'Spacing/4', resolvedType: 'FLOAT', value: 16 },
  };
  const variable = (id) =>
    vars[id] && {
      id,
      key: `key-${id}`,
      name: vars[id].name,
      resolvedType: vars[id].resolvedType,
      variableCollectionId: 'c1',
      valuesByMode: { m1: vars[id].value },
      codeSyntax: {},
      resolveForConsumer() {
        return { value: vars[id].value, resolvedType: vars[id].resolvedType };
      },
    };
  // Nodes behave like the Plugin API: unknown IDs resolve to null, and JSON_REST_V1 exports return
  // the same JSON as the REST nodes endpoint.
  const find = (id, n = entry.document) => (n.id === id ? n : (n.children ?? []).reduce((hit, c) => hit ?? find(id, c), null));
  const nodeProxy = (raw) => ({
    id: raw.id,
    name: raw.name,
    type: raw.type,
    removed: false,
    // Image fills carry an imageHash in the Plugin API where REST has an imageRef.
    fills: (raw.fills ?? []).map((p) => (p.type === 'IMAGE' ? { ...p, imageHash: p.imageRef } : p)),
    findAll(match) {
      const out = [];
      const walk = (r) => {
        for (const c of r.children ?? []) {
          const p = nodeProxy(c);
          if (match(p)) out.push(p);
          walk(c);
        }
      };
      walk(raw);
      return out;
    },
    absoluteBoundingBox: raw.absoluteBoundingBox,
    absoluteRenderBounds: raw.absoluteRenderBounds ?? raw.absoluteBoundingBox,
    async exportAsync(opts = {}) {
      if (opts.format === 'JSON_REST_V1') {
        if (figma.failExports) throw new Error('export failed');
        return { document: structuredClone(raw), components: entry.components, componentSets: entry.componentSets, styles: entry.styles, schemaVersion: 0 };
      }
      if (opts.format === 'SVG') {
        figma.svgExports.push(opts);
        const b = raw.absoluteBoundingBox ?? { width: 24, height: 24 };
        return new Uint8Array(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.width}" height="${b.height}" viewBox="0 0 ${b.width} ${b.height}"><rect width="${b.width}" height="${b.height}" fill="#E03"/></svg>`));
      }
      // Like Figma desktop, image exports cannot finish while it is not rendering.
      if (figma.rendering === false) throw new Error(`mock: ${opts.format} export while Figma is not rendering would hang`);
      return new Uint8Array(PNG);
    },
  });
  // Layers the plugin creates (uploads) land on a page that keeps its children, like Figma's.
  let nextId = 100;
  const page = {
    id: '0:1',
    name: 'Page 1',
    type: 'PAGE',
    removed: false,
    children: [],
    selection: [{ id: '1:2', name: 'Product Card', type: 'FRAME', removed: false }],
    appendChild(node) {
      if (node.parent) node.parent.children = node.parent.children.filter((c) => c !== node);
      this.children.push(node);
      node.parent = this;
    },
  };
  const layer = (type, name, width, height) => {
    const node = {
      id: `${nextId++}:1`,
      name,
      type,
      removed: false,
      x: 0,
      y: 0,
      width,
      height,
      fills: [],
      parent: null,
      resize(w, h) {
        this.width = w;
        this.height = h;
      },
      remove() {
        this.removed = true;
      },
    };
    page.appendChild(node);
    return node;
  };
  const stored = new Map([['stored_lib', 'from storage']]);
  const figma = {
    failExports: false,
    rendering: true,
    svgExports: [],
    skipInvisibleInstanceChildren: false,
    showUI() {},
    ui: { postMessage: (m) => toUi(m), onmessage: null },
    on() {},
    root: {
      name: file.name,
      children: [
        { id: '0:1', name: 'Page 1', type: 'PAGE' },
        { id: '5:0', name: 'Components', type: 'PAGE' },
      ],
      findAllWithCriteria: () => [
        { id: '10:0', key: 'setkey', name: 'Button', type: 'COMPONENT_SET', description: 'Primary action button', children: [{}], parent: { type: 'PAGE', name: 'Components' } },
      ],
    },
    editorType: 'figma',
    fileKey: file.key,
    currentUser: { id: 'u1', name: 'Dev' },
    currentPage: page,
    viewport: { center: { x: 500, y: 300 } },
    clientStorage: {
      getAsync: async (k) => stored.get(k),
      setAsync: async (k, v) => void stored.set(k, v),
      deleteAsync: async (k) => void stored.delete(k),
      keysAsync: async () => [...stored.keys()],
    },
    base64Encode: (u8) => Buffer.from(u8).toString('base64'),
    base64Decode: (b64) => new Uint8Array(Buffer.from(b64, 'base64')),
    images: [],
    createImage(bytes) {
      const img = { hash: `hash${this.images.length}`, bytes, getSizeAsync: async () => ({ width: 1, height: 1 }) };
      this.images.push(img);
      return img;
    },
    createFrame: () => layer('FRAME', 'Frame', 100, 100),
    createNodeFromSvg: () => layer('FRAME', 'Svg', 24, 24),
    commitUndo() {},
    loadAllPagesAsync: async () => {},
    getNodeByIdAsync: async (id) => {
      const raw = find(id);
      return raw ? nodeProxy(raw) : null;
    },
    sizeRequests: [],
    getImageByHash: (hash) =>
      hash === 'abc123'
        ? {
            getBytesAsync: async () => new Uint8Array(JPEG),
            getSizeAsync: async () => {
              figma.sizeRequests.push(hash);
              return { width: 640, height: 480 };
            },
          }
        : null,
    getLocalPaintStylesAsync: async () => [],
    getLocalTextStylesAsync: async () => [{ id: 'S:title', key: 'k1', name: 'Heading/H3', description: '' }],
    getLocalEffectStylesAsync: async () => [{ id: 'S:shadow', key: 'k2', name: 'Elevation/Card', description: '' }],
    getLocalGridStylesAsync: async () => [],
    createRectangle: () => ({ id: '99:1', name: 'Rectangle', type: 'RECTANGLE', removed: false }),
    variables: {
      getVariableByIdAsync: async (id) => variable(id) ?? null,
      getVariableCollectionByIdAsync: async () => ({ id: 'c1', name: 'Tokens', defaultModeId: 'm1' }),
      getLocalVariableCollectionsAsync: async () => [{ id: 'c1', name: 'Tokens' }],
      getLocalVariablesAsync: async () => Object.keys(vars).map(variable),
    },
    teamLibrary: { getAvailableLibraryVariableCollectionsAsync: async () => [], getVariablesInLibraryCollectionAsync: async () => [] },
  };
  new Function('figma', '__html__', src)(figma, '');

  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  await once(ws, 'open');
  toUi = (m) => ws.send(JSON.stringify(m.payload));
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    if (msg.type === 'request') figma.ui.onmessage({ type: 'request', port, request: msg });
  });
  const welcome = once(ws, 'message');
  figma.ui.onmessage({ type: 'ready' });
  assert.equal(JSON.parse((await welcome)[0].toString()).type, 'welcome');
  return { ws, figma };
}

// The server prefixes every tool by default so it never collides with the official Figma MCP.
const P = 'figma_local_';
const call = (name, args = {}) => client.callTool({ name: P + name, arguments: args });
const texts = (res) => res.content.filter((c) => c.type === 'text').map((c) => c.text);

/** Start a server instance over stdio. Every instance gets the same bridge port and secret. */
async function startClient(extraEnv = {}) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['dist/index.js'],
    cwd: root,
    env: {
      ...process.env,
      FIGMA_ACCESS_TOKEN: 'test-token',
      FIGMA_API_BASE: apiBase,
      FIGMA_BRIDGE_PORTS: String(BRIDGE_PORT),
      FIGMA_BRIDGE_SECRET_FILE: path.join(secretDir, 'bridge-secret'),
      FIGMA_ASSET_DIR: assetDir,
      FIGMA_LIB_DIR: libDir,
      ...extraEnv,
    },
    stderr: 'pipe',
  });
  const c = new Client({ name: 'e2e', version: '1.0.0' });
  await c.connect(transport);
  return c;
}

before(async () => {
  mkdirSync(libDir, { recursive: true });
  writeFileSync(path.join(libDir, 'demo_lib.js'), 'return { twice: (n) => n * 2 };');
  writeFileSync(path.join(libDir, 'demo_data.json'), '{"color": "#EE0033"}');
  writeFileSync(path.join(libDir, 'ns%3Akey.txt'), 'colon');
  mkdirSync(uploadDir, { recursive: true });
  writeFileSync(path.join(uploadDir, 'photo.png'), PNG);
  writeFileSync(path.join(uploadDir, 'icon.svg'), SVG);
  writeFileSync(path.join(uploadDir, 'notes.txt'), 'not an image');
  api = await startApi();
  apiBase = `http://127.0.0.1:${api.address().port}`;
  client = await startClient();
});

after(async () => {
  plugin?.ws.close();
  await client?.close();
  await relay?.close();
  api?.close();
  rmSync(assetDir, { recursive: true, force: true });
  rmSync(secretDir, { recursive: true, force: true });
  rmSync(libDir, { recursive: true, force: true });
  rmSync(uploadDir, { recursive: true, force: true });
});

test('exposes the official tools under the figma_local_ prefix', async () => {
  const { tools } = await client.listTools();
  const names = tools.map((t) => t.name).sort();
  assert.deepEqual(
    names,
    [
      'download_assets',
      'get_code_connect_map',
      'get_design_context',
      'get_figjam',
      'get_job',
      'get_libraries',
      'get_metadata',
      'get_screenshot',
      'get_variable_defs',
      'search_design_system',
      'upload_assets',
      'use_figma',
      'use_figma_batch',
      'whoami',
    ].map((n) => P + n),
  );
  const ctx = tools.find((t) => t.name === `${P}get_design_context`);
  assert.deepEqual(ctx.inputSchema.required.sort(), ['fileKey', 'nodeId']);
  // Cross-references in descriptions point at the prefixed names too.
  const meta = tools.find((t) => t.name === `${P}get_metadata`);
  assert.match(meta.description, /Always prefer figma_local_get_design_context\./);
  assert.doesNotMatch(meta.description, /(?<!figma_local_)get_design_context/);
  assert.match(client.getInstructions(), /figma_local_use_figma: run Plugin API JavaScript/);
});

test('whoami reports the user and an idle bridge', async () => {
  const info = JSON.parse(texts(await call('whoami'))[0]);
  assert.equal(info.user.handle, 'Dev');
  assert.equal(info.auth.method, 'personal-access-token');
  assert.equal(info.bridge.mode, 'host');
  assert.equal(info.bridge.listening, true);
  assert.equal(info.bridge.port, BRIDGE_PORT);
  assert.deepEqual(info.bridge.plugins, []);
});

test('get_metadata lists pages without a nodeId and accepts a pasted URL', async () => {
  const [xml] = texts(await call('get_metadata', { fileKey: FILE_KEY }));
  assert.match(xml, /<canvas id="0:1" name="Page 1" \/>/);
  const [nodeXml] = texts(await call('get_metadata', { fileKey: `https://www.figma.com/design/${FILE_KEY}/Shop?node-id=1-2` }));
  assert.match(nodeXml, /^<frame id="1:2" name="Product Card"/);
});

test('get_design_context returns code, context and a screenshot', async () => {
  const res = await call('get_design_context', { fileKey: FILE_KEY, nodeId: '1-2', clientFrameworks: 'react', clientLanguages: 'typescript' });
  assert.ok(!res.isError, texts(res).join('\n'));
  const [code, notes] = texts(res);
  assert.match(code, /export default function ProductCard/);
  assert.ok(code.includes(`const imgPhoto = "${apiBase}/cdn/photo.jpg";`), code);
  assert.ok(code.includes(`const imgIconCart = "${apiBase}/cdn/I1%3A7%3B10%3A2.svg";`), code);
  const context = JSON.parse(notes.slice(notes.indexOf('{')));
  assert.equal(context.componentInstances[0].component, 'Button / Variant=Primary');
  assert.equal(context.componentInstances[0].codeConnect.codeConnectSrc, 'https://github.com/acme/ui/Button.tsx');
  assert.equal(context.styles['Heading/H3'], 'Font(family: "Inter", style: Semi Bold, size: 20, weight: 600, lineHeight: 28, letterSpacing: 0)');
  assert.deepEqual(context.unresolvedVariableIds.sort(), ['VariableID:1:5', 'VariableID:1:6']);
  const img = res.content.find((c) => c.type === 'image');
  assert.equal(img.mimeType, 'image/png');
  assert.equal(img.data, PNG.toString('base64'));
});

test('get_screenshot scales to maxDimension and returns a URL', async () => {
  const res = await call('get_screenshot', { fileKey: FILE_KEY, nodeId: '1:2' });
  const meta = JSON.parse(texts(res)[0]);
  assert.equal(meta.original_width, 336);
  assert.equal(meta.original_height, 436);
  assert.equal(meta.height, 1024);
  assert.equal(meta.width, 789);
  assert.match(texts(res)[1], /curl -L -o figma-1-2\.png/);
  assert.ok(!res.content.some((c) => c.type === 'image'));
});

test('download_assets reports export, raw images with real format, and svgs', async () => {
  const out = JSON.parse(texts(await call('download_assets', { fileKey: FILE_KEY, nodeId: '1:2' }))[0]);
  assert.equal(out.export.format, 'png');
  assert.equal(out.export.scale, 1);
  assert.deepEqual(out.rawImages.map((r) => [r.imageRef, r.format]), [['abc123', 'jpeg']]);
  assert.deepEqual(out.svgAssets.map((s) => s.nodeId), ['I1:7;10:2']);
});

test('get_variable_defs without the plugin returns styles and flags unnamed variables', async () => {
  const res = await call('get_variable_defs', { fileKey: FILE_KEY, nodeId: '1:2' });
  const defs = JSON.parse(texts(res)[0]);
  assert.ok(defs['Heading/H3'].startsWith('Font('));
  assert.ok(defs['Elevation/Card'].startsWith('Effect(type: DROP_SHADOW'));
  assert.match(texts(res)[1], /2 bound variable\(s\) could not be named/);
});

test('use_figma explains how to connect when no plugin is running', async () => {
  const res = await call('use_figma', { fileKey: FILE_KEY, code: 'figma.root.name', description: 'read name' });
  assert.equal(res.isError, true);
  assert.match(texts(res)[0], /No Figma plugin is connected/);
});

test('the bridge rejects connections from web origins', async () => {
  const ws = new WebSocket(`ws://127.0.0.1:${BRIDGE_PORT}`, { headers: { Origin: 'https://evil.example' } });
  const [code] = await once(ws, 'close');
  assert.equal(code, 1008);
});

test('the bridge also accepts the IPv6 loopback that "localhost" may resolve to', async (t) => {
  const ws = new WebSocket(`ws://[::1]:${BRIDGE_PORT}`);
  const outcome = await Promise.race([once(ws, 'open').then(() => 'open'), once(ws, 'error').then(([e]) => e.code)]);
  if (outcome === 'EADDRNOTAVAIL' || outcome === 'EAFNOSUPPORT') return t.skip('no IPv6 on this machine');
  assert.equal(outcome, 'open');
  ws.close();
});

test('the plugin connects and shows up in whoami', async () => {
  plugin = await startFakePlugin();
  const info = JSON.parse(texts(await call('whoami'))[0]);
  assert.equal(info.bridge.plugins.length, 1);
  assert.equal(info.bridge.plugins[0].fileKey, FILE_KEY);
  assert.equal(info.bridge.plugins[0].fileName, 'Shop UI');
});

test('get_metadata prepends the plugin selection', async () => {
  const [xml] = texts(await call('get_metadata', { fileKey: FILE_KEY }));
  assert.match(xml, /^Currently selected nodes:\n- 1:2 Product Card \(FRAME\)/);
});

test('with the plugin open, reads go through it and make no REST file calls', async () => {
  requests.length = 0;
  const ctx = await call('get_design_context', { fileKey: FILE_KEY, nodeId: '1:2' });
  assert.ok(!ctx.isError, texts(ctx).join('\n'));
  const [code, notes] = texts(ctx);
  const photo = code.match(/const imgPhoto = "([^"]+)";/)[1];
  assert.ok(photo.endsWith('.jpg') && existsSync(photo), photo);
  const icon = code.match(/const imgIconCart = "([^"]+)";/)[1];
  assert.ok(icon.endsWith('.svg') && existsSync(icon), icon);
  assert.equal(JSON.parse(notes.slice(notes.indexOf('{'))).source, 'plugin');
  assert.match(notes, /no REST API quota was used/);
  assert.equal(ctx.content.find((c) => c.type === 'image').data, PNG.toString('base64'));

  const shot = await call('get_screenshot', { fileKey: FILE_KEY, nodeId: '1:2' });
  const meta = JSON.parse(texts(shot)[0]);
  assert.equal(meta.source, 'plugin');
  assert.deepEqual([meta.original_width, meta.original_height, meta.width, meta.height], [336, 436, 789, 1024]);
  assert.ok(existsSync(meta.file), meta.file);
  assert.match(texts(shot)[1], /Rendered by the Figma plugin and saved to/);

  const assets = JSON.parse(texts(await call('download_assets', { fileKey: FILE_KEY, nodeId: '1:2' }))[0]);
  assert.equal(assets.source, 'plugin');
  assert.ok(existsSync(assets.export.file));
  assert.deepEqual(assets.rawImages.map((r) => [r.imageRef, r.format]), [['abc123', 'jpeg']]);
  assert.ok(existsSync(assets.rawImages[0].file));
  assert.ok(existsSync(assets.svgAssets[0].file));

  const [xml] = texts(await call('get_metadata', { fileKey: FILE_KEY, nodeId: '1:2' }));
  assert.match(xml, /<frame id="1:2" name="Product Card"/);
  const defs = JSON.parse(texts(await call('get_variable_defs', { fileKey: FILE_KEY, nodeId: '1:2' }))[0]);
  assert.equal(defs['Heading/H3'].startsWith('Font('), true);

  assert.deepEqual(fileReads(), [], 'no REST file, node or image reads while the plugin is open');
});

test('falls back to REST when the plugin cannot read a node', async () => {
  plugin.figma.failExports = true;
  try {
    const res = await call('get_metadata', { fileKey: FILE_KEY, nodeId: '1:2' });
    assert.ok(!res.isError, texts(res).join('\n'));
    assert.match(texts(res)[0], /<frame id="1:2" name="Product Card"/);
  } finally {
    plugin.figma.failExports = false;
  }
});

test('variables resolve through the plugin', async () => {
  const defs = JSON.parse(texts(await call('get_variable_defs', { fileKey: FILE_KEY, nodeId: '1:2' }))[0]);
  assert.equal(defs['Surface/Default'], '#ffffff');
  assert.equal(defs['Spacing/4'], '16');
  const [code] = texts(await call('get_design_context', { fileKey: FILE_KEY, nodeId: '1:2', excludeScreenshot: true }));
  assert.ok(code.includes('bg-[color:var(--surface-default,#ffffff)]'), code);
  assert.ok(code.includes('gap-[var(--spacing-4,16px)]'), code);
});

test('use_figma returns expression values', async () => {
  const res = await call('use_figma', { fileKey: FILE_KEY, code: 'figma.currentPage.name', description: 'page name' });
  assert.ok(!res.isError, texts(res).join('\n'));
  assert.equal(texts(res)[0], '"Page 1"');
});

test('use_figma runs bodies, captures logs, serializes nodes and returns exports as images', async () => {
  const code = `
    const rect = figma.createRectangle();
    console.log('made', rect.id);
    const node = await figma.getNodeByIdAsync('1:2');
    return { rect, png: await node.exportAsync({ format: 'PNG' }) };`;
  const res = await call('use_figma', { fileKey: FILE_KEY, code, description: 'create and export' });
  assert.ok(!res.isError, texts(res).join('\n'));
  const body = JSON.parse(texts(res)[0]);
  assert.deepEqual(body.rect, { id: '99:1', name: 'Rectangle', type: 'RECTANGLE' });
  assert.equal(body.png.format, 'png');
  assert.equal(texts(res)[1], 'console:\nmade 99:1');
  assert.equal(res.content.find((c) => c.type === 'image').data, PNG.toString('base64'));
});

test('use_figma surfaces plugin errors with console output', async () => {
  const res = await call('use_figma', { fileKey: FILE_KEY, code: "console.warn('about to fail'); throw new Error('boom');", description: 'fail' });
  assert.equal(res.isError, true);
  assert.match(texts(res)[0], /^Error: boom/);
  assert.match(texts(res)[0], /\[warn\] about to fail/);
});

test('use_figma refuses a file the plugin is not open in', async () => {
  const res = await call('use_figma', { fileKey: 'OTHERFILEKEY1234567890ab', code: '1', description: 'wrong file' });
  assert.equal(res.isError, true);
  assert.match(texts(res)[0], /No connected plugin is running in file OTHERFILEKEY/);
});

const jobIdIn = (s) => s.match(/job ([0-9a-f-]{36})/)?.[1];
const sendContext = (extra) =>
  plugin.ws.send(JSON.stringify({ type: 'context', fileName: 'Shop UI', pageName: 'Page 1', selection: [], ...extra }));

test('whoami reports the plugin build, its features and the helper libraries', async () => {
  const info = JSON.parse(texts(await call('whoami'))[0]);
  assert.equal(info.bridge.plugins[0].version, '0.3.0');
  assert.ok(info.bridge.plugins[0].features.includes('svgRender'));
  assert.ok(info.bridge.plugins[0].features.includes('jobs'));
  assert.equal(info.libs.dir, libDir);
  assert.deepEqual(info.libs.names, ['demo_data', 'demo_lib', 'ns:key']);
  assert.equal(info.restFallback, 'auto');
});

test('use_figma serves helper libraries through clientStorage and mcp.libs', async () => {
  const code = `
    const AF = Object.getPrototypeOf(async function () {}).constructor;
    const L = await new AF('figma', await figma.clientStorage.getAsync('demo_lib'))(figma);
    return {
      twice: L.twice(21),
      color: mcp.libs.demo_data.color,
      colon: await figma.clientStorage.getAsync('ns:key'),
      stored: await figma.clientStorage.getAsync('stored_lib'),
      page: figma.currentPage.name,
    };`;
  const res = await call('use_figma', { fileKey: FILE_KEY, code, description: 'use libs', libs: ['demo_*', 'ns:key'] });
  assert.ok(!res.isError, texts(res).join('\n'));
  assert.deepEqual(JSON.parse(texts(res)[0]), { twice: 42, color: '#EE0033', colon: 'colon', stored: 'from storage', page: 'Page 1' });
  assert.match(texts(res)[1], /^Ran in "Shop UI", page "Page 1" as job [0-9a-f-]{36}\.$/);

  const missing = await call('use_figma', { fileKey: FILE_KEY, code: '1', description: 'missing lib', libs: ['nope'] });
  assert.equal(missing.isError, true);
  assert.match(texts(missing)[0], /No helper library matches "nope" in .* It has: demo_data, demo_lib, ns:key\./);
});

test('code that declares its own mcp still runs', async () => {
  const res = await call('use_figma', { fileKey: FILE_KEY, code: 'const mcp = 5; return mcp + 1;', description: 'shadow mcp' });
  assert.ok(!res.isError, texts(res).join('\n'));
  assert.equal(texts(res)[0], '6');
});

test('use_figma calls run one at a time, in order', async () => {
  const first = call('use_figma', {
    fileKey: FILE_KEY,
    code: "globalThis.__order = ['a1']; await new Promise((r) => setTimeout(r, 300)); __order.push('a2'); return 'a';",
    description: 'slow first',
  });
  await new Promise((r) => setTimeout(r, 80));
  const second = call('use_figma', { fileKey: FILE_KEY, code: "__order.push('b'); return __order.join(',');", description: 'second' });
  const [a, b] = await Promise.all([first, second]);
  assert.equal(texts(a)[0], '"a"');
  assert.equal(texts(b)[0], '"a1,a2,b"');
});

test('a call that times out keeps running, and get_job returns its result', async () => {
  const res = await call('use_figma', {
    fileKey: FILE_KEY,
    code: "await new Promise((r) => setTimeout(r, 1500)); return 'late value';",
    description: 'slow call',
    timeoutMs: 1000,
  });
  assert.equal(res.isError, true);
  assert.match(texts(res)[0], /timed out after 1s but is still running/);
  const jobId = jobIdIn(texts(res)[0]);
  assert.ok(jobId, texts(res)[0]);

  const pending = await call('get_job', { fileKey: FILE_KEY, jobId });
  assert.equal(JSON.parse(texts(pending)[0]).status, 'running');
  assert.match(texts(pending)[1], /has not finished yet/);

  const done = await call('get_job', { fileKey: FILE_KEY, jobId, waitMs: 5000 });
  assert.ok(!done.isError, texts(done).join('\n'));
  const job = JSON.parse(texts(done)[0]);
  assert.equal(job.status, 'done');
  assert.equal(job.timedOut, true);
  assert.equal(job.finishedAfterTimeout, true);
  assert.equal(texts(done)[1], '"late value"');

  const list = JSON.parse(texts(await call('get_job', { fileKey: FILE_KEY }))[0]);
  assert.equal(list.jobs[0].id, jobId);
  assert.equal(list.jobs[0].description, 'slow call');

  const unknown = await call('get_job', { fileKey: FILE_KEY, jobId: '00000000-0000-0000-0000-000000000000' });
  assert.equal(unknown.isError, true);
  assert.match(texts(unknown)[0], /has no job/);
});

/** Plugin code that waits `ms` and reports when it ran, in which file and as which job. */
const timed = (tag, ms) =>
  `const start = Date.now(); await new Promise((r) => setTimeout(r, ${ms})); return { tag: '${tag}', file: figma.fileKey, job: mcp.jobId, start, end: Date.now() };`;
/** The text block right after each "Job N of M" header of a batch result: its value or error. */
const jobBlocks = (res) => {
  const t = texts(res);
  return t.flatMap((s, i) => (/^Job \d+ of \d+: /.test(s) ? [t[i + 1]] : []));
};
const SECOND_FILE = { key: FILE_KEY_2, name: 'Checkout UI' };
async function closePlugin(p) {
  p.ws.close();
  await once(p.ws, 'close');
  await new Promise((r) => setTimeout(r, 100));
}

test('use_figma_batch runs jobs for different files at the same time and keeps order within a file', async () => {
  const second = await startFakePlugin(BRIDGE_PORT, undefined, SECOND_FILE);
  try {
    const res = await call('use_figma_batch', {
      jobs: [
        { fileKey: FILE_KEY, code: timed('a1', 400), description: 'a1 slow' },
        { fileKey: FILE_KEY_2, code: timed('b1', 400), description: 'b1 slow' },
        { fileKey: FILE_KEY, code: timed('a2', 50), description: 'a2 after a1' },
        { fileKey: `https://www.figma.com/design/${FILE_KEY_2}/Checkout`, code: "console.log('b2 here'); throw new Error('b2 broke');", description: 'b2 fails' },
        { fileKey: FILE_KEY_2, code: timed('b3', 50), description: 'b3 still runs' },
      ],
    });
    assert.ok(!res.isError, texts(res).join('\n'));
    const summary = JSON.parse(texts(res)[0]);
    assert.deepEqual([summary.ok, summary.failed, summary.files], [4, 1, 2]);
    assert.deepEqual(
      summary.jobs.map((j) => [j.index, j.ok, j.fileName]),
      [
        [1, true, 'Shop UI'],
        [2, true, 'Checkout UI'],
        [3, true, 'Shop UI'],
        [4, false, 'Checkout UI'],
        [5, true, 'Checkout UI'],
      ],
    );
    assert.match(summary.jobs[3].error, /b2 broke/);
    assert.ok(summary.jobs[0].ms >= 390, `a1 took ${summary.jobs[0].ms}ms`);

    const [a1, b1, a2, b2, b3] = jobBlocks(res);
    const [A1, B1, A2, B3] = [a1, b1, a2, b3].map((b) => JSON.parse(b));
    assert.deepEqual([A1.file, B1.file, A2.file, B3.file], [FILE_KEY, FILE_KEY_2, FILE_KEY, FILE_KEY_2]);
    // Different files overlap in time; the same file runs in the order given.
    assert.ok(A1.start < B1.end && B1.start < A1.end, `a1 ${A1.start}-${A1.end} and b1 ${B1.start}-${B1.end} should overlap`);
    assert.ok(A2.start >= A1.end, 'a2 starts after a1 ends');
    assert.ok(B3.start >= B1.end, 'b3 starts after b1 ends, although b2 failed in between');
    assert.ok(summary.ms < 850, `the batch took ${summary.ms}ms; run one after another it takes at least 900ms`);
    // The batch's job IDs are the plugin's.
    assert.deepEqual([A1.job, B1.job, A2.job, B3.job], [0, 1, 2, 4].map((i) => summary.jobs[i].jobId));
    assert.match(b2, /^Error: b2 broke/);
    assert.match(b2, /console:\nb2 here/);
    assert.match(b2, /Failed in "Checkout UI", page "Page 1" as job [0-9a-f-]{36} after \d\.\d\ds\.$/);
    assert.match(texts(res).join('\n'), /Ran in "Shop UI", page "Page 1" as job [0-9a-f-]{36} in 0\.\d\ds\./);
  } finally {
    await closePlugin(second);
  }
});

test('use_figma_batch with wait: false returns job IDs at once, and get_job collects the results', async () => {
  const second = await startFakePlugin(BRIDGE_PORT, undefined, SECOND_FILE);
  try {
    const started = Date.now();
    const res = await call('use_figma_batch', {
      wait: false,
      jobs: [
        { fileKey: FILE_KEY, code: timed('x', 700), description: 'x slow' },
        { fileKey: FILE_KEY_2, code: 'return mcp.libs.demo_data.color', description: 'y with libs', libs: ['demo_data'] },
        { fileKey: FILE_KEY, code: "return 'after x'", description: 'z after x' },
        { fileKey: 'OTHERFILEKEY1234567890ab', code: '1', description: 'no plugin' },
        { fileKey: FILE_KEY, code: '1', description: 'missing lib', libs: ['nope'] },
      ],
    });
    assert.ok(Date.now() - started < 600, 'returns before the slow job finishes');
    assert.ok(!res.isError, texts(res).join('\n'));
    const out = JSON.parse(texts(res)[0]);
    assert.deepEqual([out.started, out.failed], [3, 2]);
    const [x, y, z, none, nolib] = out.jobs;
    assert.deepEqual([x.status, y.status, z.status, none.status, nolib.status], ['running', 'running', 'queued', 'failed', 'failed']);
    assert.match(none.error, /No connected plugin is running in file OTHERFILEKEY/);
    assert.match(nolib.error, /No helper library matches "nope"/);
    assert.match(texts(res)[1], /figma_local_get_job/);

    // z waits in this session behind x, so it shows up as queued here.
    const early = await call('get_job', { fileKey: FILE_KEY, jobId: z.jobId });
    assert.ok(!early.isError, texts(early).join('\n'));
    assert.equal(JSON.parse(texts(early)[0]).status, 'queued');
    assert.match(texts(early)[1], /waits in this session behind earlier jobs/);
    const list = JSON.parse(texts(await call('get_job', { fileKey: FILE_KEY }))[0]);
    assert.ok(list.waitingInThisSession.some((j) => j.id === z.jobId), JSON.stringify(list));
    assert.ok(list.jobs.some((j) => j.id === x.jobId && j.status === 'running'), 'the plugin knows the running job by its batch job ID');

    const zDone = await call('get_job', { fileKey: FILE_KEY, jobId: z.jobId, waitMs: 5000 });
    assert.equal(JSON.parse(texts(zDone)[0]).status, 'done');
    assert.equal(texts(zDone)[1], '"after x"');
    assert.match(texts(zDone)[2], /^Job [0-9a-f-]{36} ran in "Shop UI"/);
    const xDone = await call('get_job', { fileKey: FILE_KEY, jobId: x.jobId });
    assert.equal(JSON.parse(texts(xDone)[1]).job, x.jobId);
    const yDone = await call('get_job', { fileKey: FILE_KEY_2, jobId: y.jobId, waitMs: 5000 });
    assert.equal(texts(yDone)[1], '"#EE0033"');
    const failed = await call('get_job', { fileKey: FILE_KEY, jobId: nolib.jobId });
    assert.equal(failed.isError, true);
    assert.match(texts(failed)[1], /No helper library matches "nope"/);
  } finally {
    await closePlugin(second);
  }
});

test('use_figma_batch returns at most 5 images per call across its jobs', async () => {
  const code = "const n = await figma.getNodeByIdAsync('1:2'); return [await n.exportAsync({ format: 'PNG' }), await n.exportAsync({ format: 'PNG' })];";
  const res = await call('use_figma_batch', { jobs: [1, 2, 3].map((i) => ({ fileKey: FILE_KEY, code, description: `two exports ${i}` })) });
  assert.ok(!res.isError, texts(res).join('\n'));
  assert.equal(res.content.filter((c) => c.type === 'image').length, 5);
  const third = JSON.parse(jobBlocks(res)[2]);
  assert.match(third[0].note, /returned as image #5/);
  assert.equal(third[1].base64, PNG.toString('base64'), 'past the cap, bytes stay in the text');
  // Each job's images follow its own text.
  const kinds = res.content.map((c) => (c.type === 'image' ? 'img' : /^Job \d/.test(c.text) ? 'job' : 'txt'));
  assert.deepEqual(kinds.filter((k) => k !== 'txt'), ['job', 'img', 'img', 'job', 'img', 'img', 'job', 'img']);
});

test('upload_assets turns files into image fills and SVG layers', async () => {
  const before = plugin.figma.images.length;
  const res = await call('upload_assets', {
    fileKey: FILE_KEY,
    assets: [
      { path: path.join(uploadDir, 'photo.png') },
      { path: path.join(uploadDir, 'icon.svg'), name: 'Icon' },
      { path: path.join(uploadDir, 'photo.png'), nodeId: '1:2' },
      { path: path.join(uploadDir, 'notes.txt') },
    ],
    scaleMode: 'FIT',
  });
  assert.ok(!res.isError, texts(res).join('\n'));
  const out = JSON.parse(texts(res)[0]);
  assert.equal(out.uploaded, 3);
  assert.equal(out.failed, 1);
  const [photo, icon, fill, bad] = out.results;
  assert.deepEqual([photo.ok, photo.format, photo.type, photo.width, photo.height, photo.name], [true, 'png', 'FRAME', 1, 1, 'photo']);
  assert.ok(photo.imageHash);
  assert.deepEqual([icon.ok, icon.format, icon.name], [true, 'svg', 'Icon']);
  assert.deepEqual([fill.ok, fill.id, fill.applied], [true, '1:2', 'fill']);
  assert.match(bad.error, /unsupported format/);
  assert.deepEqual(Buffer.from(plugin.figma.images[before].bytes), PNG);

  // New layers go to the right of what is already on the page.
  const page = plugin.figma.currentPage;
  const frame = page.children.find((c) => c.id === photo.id);
  const svg = page.children.find((c) => c.id === icon.id);
  assert.deepEqual(frame.fills, [{ type: 'IMAGE', imageHash: photo.imageHash, scaleMode: 'FIT' }]);
  assert.equal(svg.x, frame.x + frame.width + 100);
});

/** Hide or show Figma for a fake plugin: the plugin hears it from its UI, the server from the context. */
async function setVisible(p, visible) {
  p.figma.rendering = visible;
  p.figma.ui.onmessage({ type: 'visibility', visible });
  p.ws.send(JSON.stringify({ type: 'context', fileName: 'Shop UI', pageName: 'Page 1', selection: [], visible }));
  await new Promise((r) => setTimeout(r, 100));
}
const pngSize = (buf) => ({ width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 1, `${actual} is not within 1 of ${expected}`);

test('while Figma is hidden, renders are drawn from SVG exports and never fall back to REST', async () => {
  await setVisible(plugin, false);
  try {
    requests.length = 0;
    plugin.figma.svgExports.length = 0;
    plugin.figma.sizeRequests.length = 0;

    // The mock exports the node's bounding box as SVG; it is drawn at the screenshot's scale.
    const box = entry.document.absoluteBoundingBox;
    const shot = await call('get_screenshot', { fileKey: FILE_KEY, nodeId: '1:2', enableBase64Response: true });
    assert.ok(!shot.isError, texts(shot).join('\n'));
    const meta = JSON.parse(texts(shot)[0]);
    assert.equal(meta.via, 'svg');
    assert.ok(meta.scale > 2 && meta.scale < 2.4, `scale ${meta.scale}`);
    near(meta.width, box.width * meta.scale);
    near(meta.height, box.height * meta.scale);
    assert.match(texts(shot)[1], /drawn from an SVG export because Figma is not rendering/);
    const saved = readFileSync(meta.file);
    assert.equal(saved.subarray(1, 4).toString(), 'PNG');
    assert.deepEqual(pngSize(saved), { width: meta.width, height: meta.height });
    const inline = shot.content.find((c) => c.type === 'image');
    assert.equal(inline.mimeType, 'image/png');
    assert.equal(plugin.figma.svgExports[0].svgOutlineText, true, 'text is exported as outlines, so no fonts are needed');
    assert.ok(plugin.figma.sizeRequests.includes('abc123'), 'image sizes are asked for before a hidden SVG export');

    const ctx = await call('get_design_context', { fileKey: FILE_KEY, nodeId: '1:2' });
    assert.ok(!ctx.isError, texts(ctx).join('\n'));
    assert.doesNotMatch(texts(ctx).join('\n'), /not rendered|unavailable/);
    assert.ok(ctx.content.some((c) => c.type === 'image'));

    // Agent code: a PNG export becomes a stand-in that the server returns as a PNG image.
    const res = await call('use_figma', {
      fileKey: FILE_KEY,
      code: `const n = await figma.getNodeByIdAsync('1:2');
return { visible: mcp.visible, shot: await mcp.exportAsync(n, { format: 'PNG', constraint: { type: 'SCALE', value: 0.5 } }) };`,
      description: 'export while hidden',
    });
    assert.ok(!res.isError, texts(res).join('\n'));
    const body = JSON.parse(texts(res)[0]);
    assert.equal(body.visible, false);
    assert.equal(body.shot.format, 'png');
    assert.match(body.shot.note, /returned as image #1, drawn from an SVG export/);
    const img = res.content.find((c) => c.type === 'image');
    assert.deepEqual(pngSize(Buffer.from(img.data, 'base64')), { width: 160, height: 210 });

    // download_assets: a JPG request comes back as PNG; PDF cannot be drawn and fails at once.
    const assets = JSON.parse(texts(await call('download_assets', { fileKey: FILE_KEY, nodeId: '1:2', defaultFormat: 'jpg', defaultScale: 2 }))[0]);
    assert.equal(assets.export.format, 'png');
    assert.match(assets.export.file, /\.png$/);
    assert.match(assets.export.note, /SVG export/);
    assert.deepEqual(pngSize(readFileSync(assets.export.file)), { width: 640, height: 840 });
    const pdf = await call('download_assets', { fileKey: FILE_KEY, nodeId: '1:2', defaultFormat: 'pdf' });
    assert.equal(pdf.isError, true);
    assert.match(texts(pdf)[0], /not rendering/);

    assert.deepEqual(fileReads(), [], 'hidden renders must not spend REST quota');
    const info = JSON.parse(texts(await call('whoami'))[0]);
    assert.equal(info.bridge.plugins[0].visible, false);
  } finally {
    await setVisible(plugin, true);
  }
  const shot = await call('get_screenshot', { fileKey: FILE_KEY, nodeId: '1:2' });
  assert.ok(!shot.isError, texts(shot).join('\n'));
  assert.equal(JSON.parse(texts(shot)[0]).via, undefined, 'visible again: a normal PNG export');
});

test('with a plugin build that cannot export SVG while hidden, renders fail at once without REST', async () => {
  plugin.ws.close();
  await once(plugin.ws, 'close');
  await new Promise((r) => setTimeout(r, 100));
  const old = await startFakePlugin(BRIDGE_PORT, (code) => code.replace(", 'svgRender'", ''));
  try {
    await setVisible(old, false);
    requests.length = 0;
    const started = Date.now();
    const shot = await call('get_screenshot', { fileKey: FILE_KEY, nodeId: '1:2' });
    assert.equal(shot.isError, true);
    assert.match(texts(shot)[0], /Figma is hidden, minimized or covered/);
    assert.ok(Date.now() - started < 5000);

    const ctx = await call('get_design_context', { fileKey: FILE_KEY, nodeId: '1:2' });
    assert.ok(!ctx.isError, texts(ctx).join('\n'));
    assert.match(texts(ctx)[1], /SVG assets were not rendered: Figma is hidden/);
    assert.match(texts(ctx).at(-1), /Screenshot unavailable: Figma is hidden/);
    assert.deepEqual(fileReads(), [], 'hidden renders must not spend REST quota');
  } finally {
    old.ws.close();
    await once(old.ws, 'close');
    await new Promise((r) => setTimeout(r, 100));
    plugin = await startFakePlugin();
  }
});

test('search_design_system finds components, styles and plugin variables', async () => {
  const res = await call('search_design_system', {
    fileKey: FILE_KEY,
    queries: [
      { entity: 'component', query: 'button' },
      { entity: 'style', query: 'heading' },
      { entity: 'variable', query: 'surface' },
    ],
  });
  const { results } = JSON.parse(texts(res)[0]);
  assert.equal(results[0].matches[0].name, 'Button');
  assert.equal(results[0].matches[0].type, 'COMPONENT_SET');
  assert.equal(results[0].matches[0].variants, 1);
  assert.equal(results[1].matches[0].name, 'Heading/H3');
  assert.equal(results[2].matches[0].name, 'Surface/Default');
});

test('get_code_connect_map maps instances to dev resource links', async () => {
  const map = JSON.parse(texts(await call('get_code_connect_map', { fileKey: FILE_KEY, nodeId: '1:2' }))[0]);
  assert.deepEqual(map['1:7'], { codeConnectSrc: 'https://github.com/acme/ui/Button.tsx', codeConnectName: 'Button.tsx', component: 'Variant=Primary' });
});

test('get_libraries degrades gracefully when library lookups fail', async () => {
  const res = await call('get_libraries', { fileKey: FILE_KEY });
  assert.ok(!res.isError, texts(res).join('\n'));
  const out = JSON.parse(texts(res)[0]);
  assert.deepEqual(out.libraries_in_use, []);
  assert.ok(out.notes.some((n) => n.includes('FIGMA_TEAM_ID')));
});

test('get_figjam refuses design files', async () => {
  const res = await call('get_figjam', { fileKey: FILE_KEY, nodeId: '1:2' });
  assert.equal(res.isError, true);
  assert.match(texts(res)[0], /not a FigJam board/);
});

test('REST errors come back as readable tool errors', async () => {
  const res = await call('get_design_context', { fileKey: FILE_KEY, nodeId: '404:404' });
  assert.equal(res.isError, true);
  assert.match(texts(res)[0], /Node 404:404 was not found/);
});

const callRelay = (name, args = {}) => relay.callTool({ name: P + name, arguments: args });

test('an instance that finds every port taken relays through the listening one', async () => {
  relay = await startClient();
  const info = JSON.parse(texts(await callRelay('whoami'))[0]);
  assert.equal(info.bridge.mode, 'relay');
  assert.equal(info.bridge.listening, false);
  assert.equal(info.bridge.relayPort, BRIDGE_PORT);
  assert.equal(info.bridge.plugins.length, 1);
  assert.equal(info.bridge.plugins[0].fileKey, FILE_KEY);

  const res = await callRelay('use_figma', { fileKey: FILE_KEY, code: 'figma.currentPage.name', description: 'page name' });
  assert.ok(!res.isError, texts(res).join('\n'));
  assert.equal(texts(res)[0], '"Page 1"');
  assert.match(texts(res)[1], /Ran in "Shop UI", page "Page 1"/);

  const failed = await callRelay('use_figma', { fileKey: FILE_KEY, code: "console.warn('about to fail'); throw new Error('boom');", description: 'fail' });
  assert.equal(failed.isError, true);
  assert.match(texts(failed)[0], /^Error: boom/);
  assert.match(texts(failed)[0], /\[warn\] about to fail/);

  requests.length = 0;
  const [xml] = texts(await callRelay('get_metadata', { fileKey: FILE_KEY, nodeId: '1:2' }));
  assert.match(xml, /<frame id="1:2" name="Product Card"/);
  assert.deepEqual(fileReads(), [], 'relayed reads go through the plugin, not REST');
});

test('relayed calls carry helper libraries, and their job IDs work with get_job', async () => {
  const res = await callRelay('use_figma', { fileKey: FILE_KEY, code: 'return mcp.libs.demo_data.color', description: 'relay libs', libs: ['demo_data'] });
  assert.ok(!res.isError, texts(res).join('\n'));
  assert.equal(texts(res)[0], '"#EE0033"');
  const jobId = jobIdIn(texts(res)[1]);
  const job = await callRelay('get_job', { fileKey: FILE_KEY, jobId });
  assert.ok(!job.isError, texts(job).join('\n'));
  assert.equal(JSON.parse(texts(job)[0]).status, 'done');
  assert.equal(texts(job)[1], '"#EE0033"');
});

test('use_figma_batch works through a relay, with the same job IDs in the plugin', async () => {
  const res = await callRelay('use_figma_batch', {
    jobs: [
      { fileKey: FILE_KEY, code: 'return mcp.libs.demo_data.color', description: 'relay batch libs', libs: ['demo_data'] },
      { fileKey: FILE_KEY, code: 'return mcp.jobId', description: 'relay batch job id' },
    ],
  });
  assert.ok(!res.isError, texts(res).join('\n'));
  const summary = JSON.parse(texts(res)[0]);
  assert.equal(summary.ok, 2);
  const [color, id] = jobBlocks(res);
  assert.equal(color, '"#EE0033"');
  assert.equal(JSON.parse(id), summary.jobs[1].jobId);
});

test('the listening instance refuses relay peers without the secret', async () => {
  const ws = new WebSocket(`ws://127.0.0.1:${BRIDGE_PORT}`);
  await once(ws, 'open');
  ws.send(JSON.stringify({ type: 'peer-hello', protocol: 1, secret: 'not-the-secret' }));
  const [code] = await once(ws, 'close');
  assert.equal(code, 1008);
});

test('the relay takes over the port when the listening instance shuts down', async () => {
  plugin.ws.close();
  await client.close();
  client = undefined;
  let info;
  for (const deadline = Date.now() + 15_000; Date.now() < deadline; ) {
    info = JSON.parse(texts(await callRelay('whoami'))[0]);
    if (info.bridge.mode === 'host') break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.equal(info.bridge.mode, 'host');
  assert.equal(info.bridge.port, BRIDGE_PORT);

  // The real plugin rescans its ports every few seconds; the fake one reconnects explicitly.
  plugin = await startFakePlugin();
  const res = await callRelay('use_figma', { fileKey: FILE_KEY, code: 'figma.currentPage.name', description: 'page name' });
  assert.ok(!res.isError, texts(res).join('\n'));
  assert.equal(texts(res)[0], '"Page 1"');
});

test('a current instance works through a host from an older build', async () => {
  // A host that behaves like 0.1 (no "call", plugin list without versions) with a current plugin,
  // and a current instance that can only relay through it.
  const LEGACY_PORT = BRIDGE_PORT + 100;
  const oldHost = await startClient({ FIGMA_BRIDGE_PORTS: String(LEGACY_PORT), FIGMA_BRIDGE_EMULATE_LEGACY_HOST: '1' });
  const legacyPlugin = await startFakePlugin(LEGACY_PORT);
  const peer = await startClient({ FIGMA_BRIDGE_PORTS: String(LEGACY_PORT) });
  const callPeer = (name, args = {}) => peer.callTool({ name: P + name, arguments: args });
  try {
    const before = JSON.parse(texts(await callPeer('whoami'))[0]);
    assert.equal(before.bridge.mode, 'relay');
    assert.equal(before.bridge.plugins[0].version, '0.3.0', 'whoami asks the plugin itself behind an old host');

    // Libraries, job IDs and get_job work by wrapping requests in mcp.call().
    const res = await callPeer('use_figma', { fileKey: FILE_KEY, code: 'return mcp.libs.demo_data.color', description: 'legacy libs', libs: ['demo_data'] });
    assert.ok(!res.isError, texts(res).join('\n'));
    assert.equal(texts(res)[0], '"#EE0033"');
    const jobId = jobIdIn(texts(res)[1]);
    assert.ok(jobId, texts(res)[1]);
    const job = await callPeer('get_job', { fileKey: FILE_KEY, jobId });
    assert.ok(!job.isError, texts(job).join('\n'));
    assert.equal(JSON.parse(texts(job)[0]).description, 'legacy libs');
    assert.equal(texts(job)[1], '"#EE0033"');


    // A timed-out wrapped call names the plugin's real job, whose late result get_job unwraps.
    const slow = await callPeer('use_figma', { fileKey: FILE_KEY, code: "await new Promise((r) => setTimeout(r, 1500)); return 'late';", description: 'legacy slow', timeoutMs: 1000 });
    assert.equal(slow.isError, true);
    const slowId = jobIdIn(texts(slow)[0]);
    assert.ok(slowId, texts(slow)[0]);
    const late = await callPeer('get_job', { fileKey: FILE_KEY, jobId: slowId, waitMs: 5000 });
    assert.equal(texts(late)[1], '"late"');

    // The old host gives the plugin its own job IDs, so get_job answers batch jobs from this session.
    const batch = JSON.parse(texts(await callPeer('use_figma_batch', { wait: false, jobs: [{ fileKey: FILE_KEY, code: "return 'legacy batch'", description: 'legacy batch' }] }))[0]);
    const got = await callPeer('get_job', { fileKey: FILE_KEY, jobId: batch.jobs[0].jobId, waitMs: 5000 });
    assert.ok(!got.isError, texts(got).join('\n'));
    assert.equal(texts(got)[1], '"legacy batch"');

    const up = JSON.parse(texts(await callPeer('upload_assets', { fileKey: FILE_KEY, assets: [{ path: path.join(uploadDir, 'photo.png') }] }))[0]);
    assert.equal(up.uploaded, 1);
    assert.equal(up.results[0].type, 'FRAME');
  } finally {
    legacyPlugin.ws.close();
    await peer.close();
    await oldHost.close();
  }
});
