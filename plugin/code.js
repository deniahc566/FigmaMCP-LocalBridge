// Main thread of the Figma MCP Bridge plugin.
// The UI iframe owns the WebSocket connections (the main thread has no network access) and relays
// requests here. Each request runs agent-supplied JavaScript with the `figma` global in scope.
//
// Requests that change the file run one at a time, in arrival order (a queue), so two calls sent
// in parallel cannot interleave at their `await`s. Every request is kept as a job: when a call
// times out its code keeps running, and its result can still be read later with the `job` method.

const PROTOCOL = 1;
const VERSION = '0.3.0';
// "mcpCall": agent code can reach the plugin's own methods through mcp.call(), which servers use
// when they relay through an older server build that only passes plain code on.
// "svgRender": while Figma is not rendering, PNG/JPG exports come back as an SVG stand-in that the
// server draws to PNG, and SVG exports still run.
const FEATURES = ['queue', 'jobs', 'storage', 'upload', 'renderGuard', 'mcpCall', 'svgRender'];
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

/** Jobs kept for the `job` method; results are kept for the newest few only. */
const MAX_JOBS = 40;
const MAX_JOBS_WITH_RESULT = 10;
/** An export pending longer than this means Figma has stopped rendering (window hidden). */
const RENDER_STUCK_MS = 20000;

figma.showUI(__html__, { width: 300, height: 176, title: 'Figma MCP Bridge', themeColors: true });

function safe(read) {
  try {
    return read();
  } catch (e) {
    return undefined;
  }
}

// ---------------------------------------------------------------------------------------------
// Context sent to the server: file, page, selection, what the plugin is busy with, render health.

const jobs = new Map();
let queueTail = Promise.resolve();
let queued = 0;
let current = null;
const pendingRenders = new Map();
let renderSeq = 0;

function selectionSummary() {
  return figma.currentPage.selection.slice(0, 50).map((n) => ({ id: n.id, name: n.name, type: n.type }));
}

function oldestRender() {
  let oldest = null;
  for (const started of pendingRenders.values()) if (oldest === null || started < oldest) oldest = started;
  return oldest;
}

function hello() {
  const user = safe(() => figma.currentUser);
  return {
    type: 'hello',
    protocol: PROTOCOL,
    version: VERSION,
    features: FEATURES,
    // Only private/development plugins can read fileKey; the server copes when it is missing.
    fileKey: safe(() => figma.fileKey),
    fileName: figma.root.name,
    editorType: figma.editorType,
    pageName: figma.currentPage.name,
    user: user ? { id: user.id, name: user.name } : undefined,
  };
}

function context() {
  return {
    type: 'context',
    fileName: figma.root.name,
    pageName: figma.currentPage.name,
    selection: selectionSummary(),
    renderSince: oldestRender(),
    busy: { current: current ? current.description || current.method : null, queued },
  };
}

function sendContext() {
  figma.ui.postMessage({ type: 'context', payload: context() });
}

// ---------------------------------------------------------------------------------------------
// Serialization of results.

function isNode(v) {
  return typeof v.id === 'string' && typeof v.type === 'string' && 'removed' in v;
}

// Turn plugin API values into plain JSON. Nodes become {id, name, type}; byte arrays become base64
// so the server can return exported images.
function serialize(value, depth, seen) {
  if (value === undefined || value === null) return null;
  const t = typeof value;
  if (t === 'string' || t === 'boolean') return value;
  if (t === 'number') return Number.isFinite(value) ? value : String(value);
  if (t === 'bigint') return String(value);
  if (t === 'function' || t === 'symbol') return undefined;
  if (value instanceof Uint8Array) {
    return { __type: 'Uint8Array', byteLength: value.byteLength, base64: figma.base64Encode(value) };
  }
  if (seen.has(value)) return '[Circular]';
  if (isNode(value)) {
    return value.removed ? { id: value.id, removed: true } : { id: value.id, name: value.name, type: value.type };
  }
  if (depth > 12) return '[MaxDepth]';
  seen.add(value);
  let out;
  if (Array.isArray(value)) {
    out = value.slice(0, 5000).map((v) => {
      const s = serialize(v, depth + 1, seen);
      return s === undefined ? null : s;
    });
  } else {
    out = {};
    for (const key of Object.keys(value)) {
      const s = serialize(value[key], depth + 1, seen);
      if (s !== undefined) out[key] = s;
    }
  }
  seen.delete(value);
  return out;
}

function formatLogArg(arg) {
  if (typeof arg === 'string') return arg;
  try {
    return JSON.stringify(serialize(arg, 0, new Set()));
  } catch (e) {
    return String(arg);
  }
}

function errorPayload(e, logs) {
  return { ok: false, error: { message: e && e.message ? e.message : String(e), stack: e && e.stack }, logs };
}

// ---------------------------------------------------------------------------------------------
// Helpers handed to agent code as `mcp`, and the clientStorage overlay for helper libraries.

/** Whether the Figma window is visible, as the UI iframe reports it (null until it does). */
let uiVisible = null;
const HIDDEN_MESSAGE =
  'Figma is hidden, minimized or covered by another window, so it is not rendering. Bring the Figma window to the front (side by side with this app is enough) and retry.';

/** How long an export may take while Figma is not rendering before it is reported as failed. */
const HIDDEN_EXPORT_MS = 20000;

/** Why Figma cannot render right now (hidden, or an earlier export stuck), or null when it can. */
function renderBlocked() {
  if (uiVisible === false) return HIDDEN_MESSAGE;
  const oldest = oldestRender();
  if (oldest !== null && Date.now() - oldest > RENDER_STUCK_MS) {
    return `An export started ${Math.round((Date.now() - oldest) / 1000)}s ago has not finished: Figma stops rendering while its window is hidden, minimized or covered. Bring Figma to the front; if exports still hang, close the Figma MCP Bridge plugin and run it again.`;
  }
  return null;
}

/** An export run while Figma is not rendering: fails after HIDDEN_EXPORT_MS instead of hanging. */
function hiddenExport(node, opts, blocked) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`The ${opts.format} export did not finish within ${HIDDEN_EXPORT_MS / 1000}s while Figma is not rendering. ${blocked}`)),
      HIDDEN_EXPORT_MS,
    );
    node.exportAsync(opts).then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/** Image hashes used by a node and its descendants (fills and strokes), at most `max`. */
function imageHashes(node, max) {
  const out = new Set();
  const visit = (n) => {
    for (const key of ['fills', 'strokes']) {
      const paints = n[key];
      if (!Array.isArray(paints)) continue;
      for (const p of paints) if (p.type === 'IMAGE' && p.imageHash && out.size < max) out.add(p.imageHash);
    }
  };
  visit(node);
  if ('findAll' in node) {
    node.findAll((n) => {
      if (out.size < max) visit(n);
      return false;
    });
  }
  return [...out];
}

/**
 * While Figma is not rendering it has not decoded images it has not drawn, and an SVG export then
 * treats each one as a 1x1 square: no size on the <image>, wrong proportions, image adjustments
 * (exposure, saturation…) missing. Asking for each image's size first makes the export correct
 * (verified live). Never throws; gives up waiting after 10 s.
 */
async function prepareImages(node) {
  try {
    const hashes = imageHashes(node, 300);
    if (!hashes.length) return;
    const sizes = hashes.map((h) => {
      try {
        const img = figma.getImageByHash(h);
        return img && typeof img.getSizeAsync === 'function' ? img.getSizeAsync().catch(() => null) : null;
      } catch (e) {
        return null;
      }
    });
    await Promise.race([Promise.all(sizes), new Promise((resolve) => setTimeout(resolve, 10000))]);
  } catch (e) {
    // The export still runs; the server draws unsized images at the size the export assumed.
  }
}

/**
 * exportAsync that keeps working while Figma is hidden or an earlier export is stuck, when image
 * exports would hang. SVG (and JSON) exports do not need Figma's renderer, so they still run. A PNG
 * or JPG export becomes an SVG export returned as a stand-in, {__mcpRender: 'svg', svg, constraint},
 * which the server draws to PNG when it is returned; it is not image bytes, so code that needs real
 * bytes inside Figma (figma.createImage) should check mcp.visible first. Other formats (PDF) fail at
 * once with a hint.
 */
async function guardedExport(node, opts) {
  const o = opts || {};
  const format = o.format || 'PNG';
  const blocked = renderBlocked();
  if (blocked) {
    if (format === 'JSON_REST_V1') return hiddenExport(node, o, blocked);
    if (format === 'SVG' || format === 'SVG_STRING') {
      await prepareImages(node);
      return hiddenExport(node, o, blocked);
    }
    if (format === 'PNG' || format === 'JPG') {
      await prepareImages(node);
      const svgOpts = { format: 'SVG', svgOutlineText: true, svgIdAttribute: false };
      if (o.contentsOnly !== undefined) svgOpts.contentsOnly = o.contentsOnly;
      if (o.useAbsoluteBounds !== undefined) svgOpts.useAbsoluteBounds = o.useAbsoluteBounds;
      const svg = await hiddenExport(node, svgOpts, blocked);
      return { __mcpRender: 'svg', requested: format, constraint: o.constraint || null, svg };
    }
    throw new Error(blocked);
  }
  const id = ++renderSeq;
  const first = pendingRenders.size === 0;
  pendingRenders.set(id, Date.now());
  if (first) sendContext();
  try {
    return await node.exportAsync(opts);
  } finally {
    pendingRenders.delete(id);
    if (pendingRenders.size === 0) sendContext();
  }
}

/**
 * A stand-in for `figma` whose clientStorage serves the helper libraries the server sent with the
 * request (overriding stored copies) and forwards everything else to the real API. figma's own
 * properties cannot be replaced (they are frozen), hence a proxy over an empty object.
 */
function figmaWithStorage(overlay) {
  const real = figma.clientStorage;
  const has = (k) => Object.prototype.hasOwnProperty.call(overlay, k);
  const storage = Object.freeze({
    getAsync: async (k) => (has(k) ? overlay[k] : real.getAsync(k)),
    setAsync: async (k, v) => {
      if (has(k)) overlay[k] = v;
      return real.setAsync(k, v);
    },
    deleteAsync: (k) => real.deleteAsync(k),
    keysAsync: async () => [...new Set([...(await real.keysAsync()), ...Object.keys(overlay)])],
  });
  return new Proxy(
    {},
    {
      get(_, key) {
        if (key === 'clientStorage') return storage;
        const v = figma[key];
        return typeof v === 'function' ? v.bind(figma) : v;
      },
      set(_, key, v) {
        figma[key] = v;
        return true;
      },
      has(_, key) {
        return key in figma;
      },
    },
  );
}

// Try the code as a single expression first so `figma.currentPage.name` returns its value,
// then as a function body that uses `return`. Code that declares its own `mcp` still compiles,
// just without the helper.
function compile(code) {
  const bodies = ['return (' + code + '\n)', code];
  const paramLists = [
    ['figma', 'console', 'mcp'],
    ['figma', 'console'],
  ];
  let lastError;
  for (const body of bodies) {
    for (const params of paramLists) {
      try {
        return new AsyncFunction(...params, body);
      } catch (e) {
        lastError = e;
      }
    }
  }
  // Some sandboxes block the Function constructor but allow indirect eval.
  for (const body of bodies) {
    try {
      return (0, eval)('(async function (figma, console, mcp) {\n' + body + '\n})');
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

function captureConsole(logs) {
  const capture = (level) => (...args) => {
    logs.push((level === 'log' ? '' : `[${level}] `) + args.map(formatLogArg).join(' '));
    console[level](...args);
  };
  return { log: capture('log'), info: capture('info'), warn: capture('warn'), error: capture('error'), debug: capture('debug') };
}

/** The `mcp` object agent code receives. */
function makeHelper(job, overlay) {
  return Object.freeze({
    exportAsync: guardedExport,
    libs: overlay || {},
    jobId: job.id,
    version: VERSION,
    features: FEATURES,
    /** Whether the Figma window is visible (null until the UI has said). */
    visible: uiVisible,
    call: (method, params) => internalCall(job, method, params || {}),
  });
}

/**
 * Run a plugin method from inside a running job. A server that relays through an older server
 * build can only send plain code, so it sends `return await mcp.call(method, params)` and unwraps
 * the result. The calling job already holds the queue, so nothing here queues again.
 */
async function internalCall(job, method, params) {
  let payload;
  if (method === 'execute') {
    if (params.description) job.description = String(params.description).slice(0, 200);
    payload = await runNested(job, params);
  } else if (method === 'upload') {
    if (params.description) job.description = String(params.description).slice(0, 200);
    try {
      payload = { ok: true, result: await upload(params), logs: [] };
    } catch (e) {
      payload = errorPayload(e, []);
    }
  } else if (method === 'job') {
    payload = await readJob(params);
  } else if (method === 'status') {
    payload = statusPayload();
  } else {
    payload = { ok: false, error: { message: `Unknown method ${method}` } };
  }
  return { __mcpCall: true, jobId: job.id, payload };
}

async function runNested(job, params) {
  const logs = [];
  const overlay = params.storage && typeof params.storage === 'object' ? params.storage : null;
  try {
    const fn = compile(params.code);
    const value = await fn(overlay ? figmaWithStorage(overlay) : figma, captureConsole(logs), makeHelper(job, overlay));
    return { ok: true, result: serialize(value, 0, new Set()), logs };
  } catch (e) {
    return errorPayload(e, logs);
  }
}

// ---------------------------------------------------------------------------------------------
// Jobs and the queue.

function newJob(id, method, params) {
  let resolveDone;
  const job = {
    id,
    method,
    description: typeof params.description === 'string' ? params.description.slice(0, 200) : undefined,
    exclusive: params.exclusive !== false,
    status: 'queued',
    queuedAt: Date.now(),
    startedAt: null,
    endedAt: null,
    timedOut: false,
    late: false,
    payload: null,
    done: new Promise((resolve) => (resolveDone = resolve)),
  };
  job.resolveDone = resolveDone;
  // Reads the server makes for its own tools (not queued) are not kept: they would push the
  // agent's jobs out of the list.
  if (job.exclusive) {
    jobs.set(id, job);
    trimJobs();
  }
  return job;
}

/** Forget the jobs that finished longest ago, and the results of all but the latest finished. */
function trimJobs() {
  const finished = [...jobs.values()].filter((j) => j.endedAt !== null).sort((a, b) => a.endedAt - b.endedAt);
  let excess = jobs.size - MAX_JOBS;
  while (excess-- > 0 && finished.length) jobs.delete(finished.shift().id);
  const keep = new Set(finished.slice(-MAX_JOBS_WITH_RESULT));
  for (const j of finished) if (!keep.has(j) && j.payload && !j.payload.dropped) j.payload = { ok: j.payload.ok, dropped: true };
}

function settle(job, payload, late) {
  job.status = payload.ok ? 'done' : 'failed';
  job.endedAt = Date.now();
  job.late = late;
  job.payload = payload;
  job.resolveDone();
  trimJobs();
}

function jobSummary(job) {
  return {
    id: job.id,
    method: job.method,
    description: job.description,
    status: job.status,
    timedOut: job.timedOut || undefined,
    finishedAfterTimeout: job.late || undefined,
    queuedAt: new Date(job.queuedAt).toISOString(),
    waitedMs: job.startedAt ? job.startedAt - job.queuedAt : Date.now() - job.queuedAt,
    ranMs: job.startedAt ? (job.endedAt || Date.now()) - job.startedAt : undefined,
  };
}

/** Run exclusive work one at a time; the queue moves on when a job finishes or times out. */
function enqueue(job, run) {
  queued++;
  sendContext();
  const result = queueTail.then(async () => {
    queued--;
    current = job;
    sendContext();
    try {
      return await run();
    } finally {
      current = null;
      sendContext();
    }
  });
  queueTail = result.catch(() => {});
  return result;
}

async function execute(job, params) {
  job.status = 'running';
  job.startedAt = Date.now();
  const logs = [];
  const sandboxConsole = captureConsole(logs);
  const timeoutMs = params.timeoutMs || 60000;
  const overlay = params.storage && typeof params.storage === 'object' ? params.storage : null;
  const scope = overlay ? figmaWithStorage(overlay) : figma;
  const helper = makeHelper(job, overlay);

  let fn;
  try {
    fn = compile(params.code);
  } catch (e) {
    const payload = errorPayload(e, logs);
    settle(job, payload, false);
    return payload;
  }

  const finish = (outcome) => {
    safe(() => figma.commitUndo());
    if (!outcome.ok) return errorPayload(outcome.e, logs);
    try {
      return { ok: true, result: serialize(outcome.v, 0, new Set()), logs };
    } catch (e) {
      return errorPayload(e, logs);
    }
  };
  const running = Promise.resolve()
    .then(() => fn(scope, sandboxConsole, helper))
    .then(
      (v) => ({ ok: true, v }),
      (e) => ({ ok: false, e }),
    );
  const TIMEOUT = {};
  let timer;
  const outcome = await Promise.race([running, new Promise((resolve) => (timer = setTimeout(() => resolve(TIMEOUT), timeoutMs)))]);
  clearTimeout(timer);

  if (outcome === TIMEOUT) {
    // The code cannot be stopped; keep its result for the `job` method when it finishes.
    job.timedOut = true;
    running.then((late) => settle(job, finish(late), true));
    return {
      ok: false,
      timedOut: true,
      jobId: job.id,
      error: {
        message: `Code timed out after ${Math.round(timeoutMs / 1000)}s but is still running in the plugin as job ${job.id}. Check it with get_job before re-running anything: running it again may apply the same changes twice.`,
      },
      logs,
    };
  }
  const payload = finish(outcome);
  settle(job, payload, false);
  return payload;
}

// ---------------------------------------------------------------------------------------------
// Upload: an image (PNG/JPEG/GIF bytes) becomes a fill, an SVG becomes editable vectors.

async function placeOnCanvas(node, params) {
  const parent = params.parentId ? await figma.getNodeByIdAsync(params.parentId) : figma.currentPage;
  if (!parent) throw new Error(`Parent ${params.parentId} was not found.`);
  if (!('appendChild' in parent) || parent.type === 'INSTANCE') throw new Error(`${parent.type} ${parent.id} cannot hold new layers.`);
  if (parent.type === 'PAGE' && parent !== figma.currentPage) await parent.loadAsync();
  // New nodes start on the current page, so leave the node itself out when measuring.
  const others = parent.children.filter((c) => c.id !== node.id);
  parent.appendChild(node);
  if (typeof params.x === 'number' && typeof params.y === 'number') {
    node.x = params.x;
    node.y = params.y;
  } else if (parent.type === 'PAGE') {
    // Right of everything on the page, so uploads never cover existing work.
    if (others.length) {
      node.x = Math.max(...others.map((c) => c.x + c.width)) + 100;
      node.y = Math.min(...others.map((c) => c.y));
    } else {
      node.x = Math.round(figma.viewport.center.x - node.width / 2);
      node.y = Math.round(figma.viewport.center.y - node.height / 2);
    }
  }
  return parent;
}

async function upload(params) {
  const target = params.nodeId ? await figma.getNodeByIdAsync(params.nodeId) : null;
  if (params.nodeId && !target) throw new Error(`Node ${params.nodeId} was not found.`);

  if (params.kind === 'svg') {
    const node = figma.createNodeFromSvg(params.svg);
    if (params.name) node.name = params.name;
    if (target) {
      if (!('appendChild' in target) || target.type === 'INSTANCE') {
        node.remove();
        throw new Error(`${target.type} ${target.id} cannot hold layers; pass a frame, or no nodeId to place the SVG on the page.`);
      }
      target.appendChild(node);
    } else {
      await placeOnCanvas(node, params);
    }
    return { id: node.id, name: node.name, type: node.type, width: node.width, height: node.height, parentId: node.parent && node.parent.id };
  }

  const image = figma.createImage(figma.base64Decode(params.base64));
  let width = params.width;
  let height = params.height;
  if (!width || !height) ({ width, height } = await image.getSizeAsync());
  const paint = { type: 'IMAGE', imageHash: image.hash, scaleMode: params.scaleMode || 'FILL' };
  if (target) {
    if (!('fills' in target)) throw new Error(`${target.type} ${target.id} cannot have an image fill.`);
    target.fills = [paint];
    return { id: target.id, name: target.name, type: target.type, imageHash: image.hash, width, height, applied: 'fill' };
  }
  const frame = figma.createFrame();
  frame.name = params.name || 'Image';
  frame.resize(width, height);
  frame.fills = [paint];
  await placeOnCanvas(frame, params);
  return { id: frame.id, name: frame.name, type: frame.type, imageHash: image.hash, width, height, parentId: frame.parent && frame.parent.id };
}

async function runUpload(job, params) {
  job.status = 'running';
  job.startedAt = Date.now();
  let payload;
  try {
    payload = { ok: true, result: await upload(params), logs: [] };
  } catch (e) {
    payload = errorPayload(e, []);
  }
  safe(() => figma.commitUndo());
  settle(job, payload, false);
  return payload;
}

// ---------------------------------------------------------------------------------------------
// Request dispatch.

async function readJob(params) {
  if (!params.id) {
    const list = [...jobs.values()].reverse().map(jobSummary);
    return { ok: true, result: { jobs: list, running: current ? current.id : null, queued } };
  }
  const job = jobs.get(params.id);
  if (!job) {
    return { ok: false, error: { message: `The plugin has no job ${params.id}. It keeps the last ${MAX_JOBS} jobs and forgets them when it is closed.` } };
  }
  const waitMs = Math.max(0, Math.min(Number(params.waitMs) || 0, 600000));
  if (job.endedAt === null && waitMs > 0) {
    let timer;
    await Promise.race([job.done, new Promise((resolve) => (timer = setTimeout(resolve, waitMs)))]);
    clearTimeout(timer);
  }
  // A job that ran a wrapped request (mcp.call) reports the inner outcome.
  let outcome = job.payload;
  if (outcome && outcome.ok && outcome.result && outcome.result.__mcpCall) outcome = outcome.result.payload;
  return { ok: true, result: { job: jobSummary(job), outcome } };
}

function statusPayload() {
  return {
    ok: true,
    result: { version: VERSION, features: FEATURES, visible: uiVisible, running: current ? jobSummary(current) : null, queued, renderSince: oldestRender() },
  };
}

async function handle(req) {
  const params = req.params || {};
  if (req.method === 'execute') {
    const job = newJob(req.id, 'execute', params);
    return job.exclusive ? enqueue(job, () => execute(job, params)) : execute(job, params);
  }
  if (req.method === 'upload') {
    const job = newJob(req.id, 'upload', params);
    return enqueue(job, () => runUpload(job, params));
  }
  if (req.method === 'job') return readJob(params);
  if (req.method === 'status') return statusPayload();
  return { ok: false, error: { message: `Unknown method ${req.method}` } };
}

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'ready') {
    figma.ui.postMessage({ type: 'hello', payload: hello() });
    sendContext();
    return;
  }
  if (msg.type === 'visibility') {
    uiVisible = Boolean(msg.visible);
    return;
  }
  if (msg.type === 'request') {
    const req = msg.request;
    let payload;
    try {
      payload = await handle(req);
    } catch (e) {
      payload = errorPayload(e, []);
    }
    figma.ui.postMessage({ type: 'response', port: msg.port, payload: Object.assign({ type: 'response', id: req.id }, payload) });
  }
};

figma.on('selectionchange', sendContext);
figma.on('currentpagechange', sendContext);
