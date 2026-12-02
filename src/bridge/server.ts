import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import path from 'node:path';
import { WebSocketServer, WebSocket, type RawData } from 'ws';
import { errorMessage } from '../util.js';

/**
 * Local WebSocket bridge to the companion Figma plugin (see plugin/).
 *
 * Plugin protocol, one JSON object per message:
 *   plugin -> server  {type:"hello", protocol, version?, features?, fileKey?, fileName, editorType, pageName, user?}
 *   plugin -> server  {type:"context", fileName, pageName, selection:[{id,name,type}], visible?, renderSince?, busy?}
 *   server -> plugin  {type:"request", id, method, params}
 *   plugin -> server  {type:"response", id, ok, result?, error?, logs?, jobId?, timedOut?}
 * Methods: "execute" {code, timeoutMs, exclusive?, storage?, description?}; with the plugin's
 * "jobs" feature also "job" {id?, waitMs?} and "status"; with "upload", "upload" {kind, ...}.
 * Plugins without a feature (older builds still open in Figma) get a clear "re-run the plugin" error.
 *
 * The plugin connects to every port in the range, so only as many server instances as there are
 * ports can host it. An instance that finds every port taken joins a hosting instance as a relay
 * peer and sends its requests through it, over the same port:
 *   peer -> host  {type:"peer-hello", protocol, secret}
 *   host -> peer  {type:"peer-welcome", protocol, plugins:[PluginInfo]}
 *   host -> peer  {type:"plugins", plugins:[PluginInfo]}   whenever a plugin connects, leaves or changes page/selection
 *   peer -> host  {type:"execute", id, connectionId, code, timeoutMs}
 *   peer -> host  {type:"call", id, connectionId, method, params, timeoutMs}   hosts whose welcome lists the "call" feature
 *   host -> peer  {type:"executed", id, ok, result?, logs, plugin?, error?}
 * The host forwards a peer's request id to the plugin unchanged, so it is also the job id the peer
 * can ask the plugin about later.
 * When its host shuts down, a peer takes the freed port or joins another host. The secret comes
 * from a file in the user's home directory, so other accounts on the machine cannot run code in the
 * user's Figma files through the loopback port.
 */

export const BRIDGE_PROTOCOL = 1;

/** host: listens on a port. relay: sends requests through a host. waiting: neither yet; retrying. */
export type BridgeMode = 'host' | 'relay' | 'waiting';

export interface PluginInfo {
  connectionId: string;
  fileKey?: string;
  fileName: string;
  editorType: string;
  pageName?: string;
  user?: { id?: string; name?: string };
  selection: { id: string; name: string; type: string }[];
  connectedAt: string;
  /** Plugin build; absent for builds older than 0.2.0. */
  version?: string;
  /** What the plugin build supports, e.g. "jobs", "upload". */
  features?: string[];
  /** False while the Figma window is hidden, minimized or covered: renders are paused then. */
  visible?: boolean;
  /** Epoch ms when the oldest export still pending started, or null. */
  renderSince?: number | null;
  /** What the plugin is running now and how many requests wait behind it. */
  busy?: { current?: string | null; queued?: number };
}

/** Options for running code in the plugin. */
export interface ExecuteOptions {
  /** false lets a read run alongside queued writes. Defaults to true (queued). */
  exclusive?: boolean;
  /** Values served by figma.clientStorage.getAsync during this run (helper libraries). */
  storage?: Record<string, unknown>;
  description?: string;
  /** The job ID to give the request (a UUID). Defaults to a new one. */
  id?: string;
}

/** Features of this server build that relay peers may rely on. */
const HOST_FEATURES = ['call'];

export function pluginHas(plugin: PluginInfo, feature: string): boolean {
  return Boolean(plugin.features?.includes(feature));
}

export interface ExecuteResult {
  result: unknown;
  logs: string[];
  plugin: PluginInfo;
}

interface Pending<T> {
  resolve: (value: T) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
  /** Whether the plugin knows the request by its id (false when it went through an older host). */
  knowsId?: boolean;
}

/** The plugin fields an older (0.1) host passes on to its peers. */
const LEGACY_FIELDS = ['connectionId', 'fileKey', 'fileName', 'editorType', 'pageName', 'user', 'selection', 'connectedAt'] as const;

interface Connection {
  ws: WebSocket;
  info: PluginInfo;
  pending: Map<string, Pending<{ result: unknown; logs: string[] }>>;
  alive: boolean;
}

interface Relay {
  ws: WebSocket;
  port: number;
  plugins: PluginInfo[];
  /** HOST_FEATURES of the host; empty for builds older than 0.2.0. */
  features: string[];
  pending: Map<string, Pending<ExecuteResult>>;
}

const MAX_PAYLOAD = 64 * 1024 * 1024;
/** How long a listening instance gets to welcome a peer. Builds without relay support never do. */
const JOIN_TIMEOUT_MS = 1_000;
const FIRST_RETRY_MS = 2_000;
const MAX_RETRY_MS = 30_000;

export class BridgeError extends Error {}

function bridgeError(message: string, logs: string[] = [], stack?: string, jobId?: string): BridgeError {
  const err = new BridgeError(message);
  (err as any).logs = logs;
  (err as any).pluginStack = stack;
  if (jobId) (err as any).jobId = jobId;
  return err;
}

function parse(raw: RawData): any {
  try {
    return JSON.parse(raw.toString());
  } catch {
    return undefined;
  }
}

function sameSecret(given: unknown, expected: string): boolean {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Read the relay secret, creating it (readable by this user only) on first use. */
async function loadSecret(file: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      const secret = (await readFile(file, 'utf8')).trim();
      if (secret.length >= 32) return secret;
      // Empty: another instance created the file a moment ago and is still writing it.
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
      const secret = randomBytes(32).toString('hex');
      try {
        await writeFile(file, secret, { mode: 0o600, flag: 'wx' });
        return secret;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`${file} does not hold a usable secret; delete it to have a new one created`);
}

export class PluginBridge {
  private wss?: WebSocketServer;
  private httpServers: Server[] = [];
  private connections = new Map<string, Connection>();
  private peers = new Set<WebSocket>();
  private relay?: Relay;
  private secret?: string;
  private heartbeat?: NodeJS.Timeout;
  private retry?: NodeJS.Timeout;
  private retryDelay = FIRST_RETRY_MS;
  private reportedWaiting = false;
  private stopped = false;
  /** Version and features of plugins behind an older host, asked of the plugin itself. */
  private probed = new Map<string, { version?: string; features: string[]; visible?: boolean }>();
  port?: number;

  constructor(
    private host: string,
    private ports: number[],
    private secretFile?: string,
    private log: (msg: string) => void = () => {},
    /** Test only: behave like a 0.1 host (no "call", plugin list without versions, fresh request ids). */
    private emulateLegacyHost = false,
  ) {}

  /**
   * Listen on the first free port, or join a listening instance as a relay when every port is
   * taken. With neither, keep retrying in the background until a port frees up.
   */
  async start(): Promise<BridgeMode> {
    if (this.secretFile) {
      try {
        this.secret = await loadSecret(this.secretFile);
      } catch (err) {
        this.log(`relaying is off: cannot read or create the bridge secret (${errorMessage(err)})`);
      }
    }
    await this.connect();
    return this.mode;
  }

  private async connect(): Promise<void> {
    if (this.stopped) return;
    if ((await this.listen()) || (await this.join())) {
      this.retryDelay = FIRST_RETRY_MS;
      this.reportedWaiting = false;
      return;
    }
    if (!this.reportedWaiting) {
      this.reportedWaiting = true;
      this.log(
        `plugin bridge waiting: ports ${this.ports.join(', ')} are in use and none accepted this instance as a relay; retrying in the background.`,
      );
    }
    this.scheduleRetry(this.retryDelay);
    this.retryDelay = Math.min(this.retryDelay * 2, MAX_RETRY_MS);
  }

  private scheduleRetry(delayMs: number) {
    if (this.stopped || this.retry) return;
    this.retry = setTimeout(() => {
      this.retry = undefined;
      void this.connect();
    }, delayMs);
    this.retry.unref();
  }

  private async listen(): Promise<boolean> {
    for (const port of this.ports) {
      const servers = await this.tryListen(port);
      if (!servers) continue;
      const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD });
      for (const srv of servers) {
        srv.on('upgrade', (req, socket, head) => wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req)));
      }
      wss.on('connection', (ws, req) => this.onConnection(ws, req));
      this.wss = wss;
      this.httpServers = servers;
      this.port = port;
      this.heartbeat = setInterval(() => this.sweep(), 30_000);
      this.heartbeat.unref();
      const loopback = this.host === '127.0.0.1' || this.host === 'localhost';
      this.log(`plugin bridge listening on ws://${loopback ? `localhost:${port} (127.0.0.1 and ::1)` : `${this.host}:${port}`}`);
      return true;
    }
    return false;
  }

  /**
   * The plugin connects to ws://localhost, which may resolve to ::1 before 127.0.0.1 (it does on
   * Windows), so a loopback host binds both addresses. A port counts as free only if every address
   * we bind is free; a machine without IPv6 just gets the IPv4 listener.
   */
  private async tryListen(port: number): Promise<Server[] | null> {
    const loopback = this.host === '127.0.0.1' || this.host === 'localhost';
    const hosts = loopback ? ['127.0.0.1', '::1'] : [this.host];
    const bound: Server[] = [];
    for (const host of hosts) {
      const srv = createServer((_req, res) => {
        res.writeHead(426, { 'content-type': 'text/plain' });
        res.end('Figma MCP bridge: WebSocket connections only.\n');
      });
      const error = await new Promise<NodeJS.ErrnoException | null>((resolve) => {
        srv.once('listening', () => resolve(null));
        srv.once('error', (err) => resolve(err));
        srv.listen(port, host);
      });
      if (!error) {
        bound.push(srv);
        continue;
      }
      const ipv6Unavailable = host === '::1' && (error.code === 'EADDRNOTAVAIL' || error.code === 'EAFNOSUPPORT');
      if (ipv6Unavailable && bound.length) continue;
      for (const s of bound) s.close();
      return null;
    }
    return bound;
  }

  /**
   * Ask every port at once and relay through the first instance that welcomes this one, so ports
   * held by builds that never answer cost one JOIN_TIMEOUT_MS in total rather than one each.
   */
  private join(): Promise<boolean> {
    if (!this.secret) return Promise.resolve(false);
    return new Promise((resolve) => {
      let unanswered = this.ports.length;
      for (const port of this.ports) {
        void this.tryJoin(port).then((relay) => {
          if (relay && !this.relay && !this.stopped) {
            this.relay = relay;
            this.log(`plugin bridge ports are all in use; relaying through the instance on port ${port}`);
            resolve(true);
          } else {
            relay?.ws.close();
          }
          if (--unanswered === 0) resolve(false);
        });
      }
    });
  }

  private tryJoin(port: number): Promise<Relay | undefined> {
    const host = this.host === 'localhost' || this.host === '0.0.0.0' || this.host === '::' ? '127.0.0.1' : this.host;
    return new Promise((resolve) => {
      const ws = new WebSocket(`ws://${host.includes(':') ? `[${host}]` : host}:${port}`, { maxPayload: MAX_PAYLOAD });
      let relay: Relay | undefined;
      const timer = setTimeout(() => ws.terminate(), JOIN_TIMEOUT_MS);
      ws.on('open', () => ws.send(JSON.stringify({ type: 'peer-hello', protocol: BRIDGE_PROTOCOL, secret: this.secret })));
      ws.on('message', (raw) => {
        const msg = parse(raw);
        if (!msg) return;
        if (!relay) {
          if (msg.type !== 'peer-welcome') return;
          clearTimeout(timer);
          relay = {
            ws,
            port,
            plugins: Array.isArray(msg.plugins) ? msg.plugins : [],
            features: Array.isArray(msg.features) ? msg.features.map(String) : [],
            pending: new Map(),
          };
          resolve(relay);
        } else if (msg.type === 'plugins' && Array.isArray(msg.plugins)) {
          relay.plugins = msg.plugins;
        } else if (msg.type === 'executed') {
          const pending = relay.pending.get(msg.id);
          if (!pending) return;
          relay.pending.delete(msg.id);
          clearTimeout(pending.timer);
          const logs = Array.isArray(msg.logs) ? msg.logs.map(String) : [];
          if (msg.ok) pending.resolve({ result: msg.result, logs, plugin: msg.plugin });
          else pending.reject(bridgeError(msg.error?.message ?? 'Plugin reported an error', logs, msg.error?.stack, msg.jobId));
        }
      });
      ws.on('error', () => {});
      ws.on('close', () => {
        clearTimeout(timer);
        if (relay) this.onRelayClosed(relay);
        else resolve(undefined);
      });
    });
  }

  private onRelayClosed(relay: Relay) {
    // A second welcome that join() turned down, never used.
    if (this.relay !== relay) return;
    this.relay = undefined;
    for (const [id, p] of relay.pending) {
      clearTimeout(p.timer);
      const check = p.knowsId === false ? 'list recent jobs with get_job (no jobId)' : `check job ${id} with get_job`;
      p.reject(
        bridgeError(
          `The instance this session relayed through shut down before the plugin replied. The code may have finished anyway: once the bridge reconnects, ${check} before re-running it.`,
          [],
          undefined,
          p.knowsId === false ? undefined : id,
        ),
      );
    }
    relay.pending.clear();
    if (this.stopped) return;
    this.log(`relay through port ${relay.port} closed; taking over a free port or joining another instance`);
    // Peers of the same host all notice at once; staggering them lets one take the freed port and
    // the rest join it.
    this.scheduleRetry(300 + Math.random() * 1_000);
  }

  async stop(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.retry);
    clearInterval(this.heartbeat);
    this.relay?.ws.close();
    for (const peer of this.peers) peer.terminate();
    this.peers.clear();
    for (const conn of this.connections.values()) conn.ws.terminate();
    this.connections.clear();
    this.wss?.close();
    await Promise.all(this.httpServers.map((s) => new Promise<void>((resolve) => s.close(() => resolve()))));
  }

  private onConnection(ws: WebSocket, req: IncomingMessage) {
    // Figma plugin iframes have an opaque ("null") origin. Refuse real web origins so an open
    // browser tab cannot pose as the plugin and receive the code the agent sends.
    const origin = req.headers.origin;
    if (origin && origin !== 'null') {
      this.log(`rejected bridge connection from origin ${origin}`);
      ws.close(1008, 'origin not allowed');
      return;
    }
    this.log(`bridge connection from ${req.socket.remoteAddress} (origin ${origin ?? 'none'}); waiting for hello`);
    ws.once('message', (raw) => {
      const first = parse(raw);
      if (first?.type === 'peer-hello') this.acceptPeer(ws, first);
      else this.acceptPlugin(ws, first);
    });
  }

  private acceptPlugin(ws: WebSocket, first: any) {
    const connectionId = randomUUID();
    const conn: Connection = {
      ws,
      pending: new Map(),
      alive: true,
      info: { connectionId, fileName: 'unknown', editorType: 'unknown', selection: [], connectedAt: new Date().toISOString() },
    };
    let greeted = false;

    const handle = (msg: any) => {
      if (!msg) return;
      if (msg.type === 'hello') {
        if (msg.protocol !== BRIDGE_PROTOCOL) {
          ws.close(1002, `protocol ${msg.protocol} unsupported; server speaks ${BRIDGE_PROTOCOL}`);
          return;
        }
        greeted = true;
        conn.info = {
          ...conn.info,
          fileKey: typeof msg.fileKey === 'string' && msg.fileKey ? msg.fileKey : undefined,
          fileName: String(msg.fileName ?? 'unknown'),
          editorType: String(msg.editorType ?? 'unknown'),
          pageName: msg.pageName,
          user: msg.user,
          version: typeof msg.version === 'string' ? msg.version : undefined,
          features: Array.isArray(msg.features) ? msg.features.map(String) : [],
        };
        this.connections.set(connectionId, conn);
        ws.send(JSON.stringify({ type: 'welcome', protocol: BRIDGE_PROTOCOL, connectionId }));
        this.log(`plugin connected: ${conn.info.fileName} (${conn.info.fileKey ?? 'file key unavailable'})`);
        this.announce();
      } else if (msg.type === 'context' && greeted) {
        if (msg.fileName) conn.info.fileName = String(msg.fileName);
        if (msg.pageName) conn.info.pageName = String(msg.pageName);
        if (Array.isArray(msg.selection)) conn.info.selection = msg.selection;
        if (typeof msg.visible === 'boolean') conn.info.visible = msg.visible;
        if ('renderSince' in msg) conn.info.renderSince = typeof msg.renderSince === 'number' ? msg.renderSince : null;
        if (msg.busy && typeof msg.busy === 'object') {
          conn.info.busy = { current: msg.busy.current ? String(msg.busy.current) : null, queued: Number(msg.busy.queued) || 0 };
        }
        this.announce();
      } else if (msg.type === 'response') {
        const pending = conn.pending.get(msg.id);
        if (!pending) return;
        conn.pending.delete(msg.id);
        clearTimeout(pending.timer);
        const logs = Array.isArray(msg.logs) ? msg.logs.map(String) : [];
        if (msg.ok) pending.resolve({ result: msg.result, logs });
        else pending.reject(bridgeError(msg.error?.message ?? 'Plugin reported an error', logs, msg.error?.stack, msg.jobId));
      }
    };

    ws.on('pong', () => (conn.alive = true));
    ws.on('message', (raw) => handle(parse(raw)));
    ws.on('close', () => {
      this.connections.delete(connectionId);
      for (const [id, p] of conn.pending) {
        clearTimeout(p.timer);
        p.reject(
          bridgeError(
            pluginHas(conn.info, 'jobs')
              ? `The Figma plugin disconnected before replying. If only the connection dropped, the code may have finished: once the plugin reconnects, check job ${id} with get_job before re-running it.`
              : 'The Figma plugin disconnected before replying.',
            [],
            undefined,
            pluginHas(conn.info, 'jobs') ? id : undefined,
          ),
        );
      }
      if (greeted) {
        this.log(`plugin disconnected: ${conn.info.fileName}`);
        this.announce();
      }
    });
    handle(first);
  }

  private acceptPeer(ws: WebSocket, hello: any) {
    if (hello.protocol !== BRIDGE_PROTOCOL) {
      ws.close(1002, `protocol ${hello.protocol} unsupported; server speaks ${BRIDGE_PROTOCOL}`);
      return;
    }
    if (!this.secret || !sameSecret(hello.secret, this.secret)) {
      this.log('rejected a relay peer that did not present the bridge secret');
      ws.close(1008, 'bad secret');
      return;
    }
    this.peers.add(ws);
    ws.send(
      JSON.stringify(
        this.emulateLegacyHost
          ? { type: 'peer-welcome', protocol: BRIDGE_PROTOCOL, plugins: this.peerList() }
          : { type: 'peer-welcome', protocol: BRIDGE_PROTOCOL, plugins: this.peerList(), features: HOST_FEATURES },
      ),
    );
    this.log(`relay peer joined (${this.peers.size} relaying through this instance)`);
    ws.on('message', (raw) => {
      const msg = parse(raw);
      if (msg?.type === 'execute') void this.serveCall(ws, msg, 'execute', { code: String(msg.code ?? '') });
      else if (msg?.type === 'call' && typeof msg.method === 'string' && !this.emulateLegacyHost) void this.serveCall(ws, msg, msg.method, msg.params ?? {});
    });
    ws.on('close', () => {
      if (!this.peers.delete(ws) || this.stopped) return;
      this.log(`relay peer left (${this.peers.size} relaying through this instance)`);
    });
  }

  /**
   * Run a peer's request in the plugin connection it picked from the list this host sent it. The
   * peer's request id goes to the plugin as is, so the peer can look the job up later.
   */
  private async serveCall(ws: WebSocket, msg: any, method: string, params: Record<string, unknown>) {
    const reply = (body: object) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'executed', id: msg.id, ...body }));
    };
    const conn = typeof msg.connectionId === 'string' ? this.connections.get(msg.connectionId) : undefined;
    if (!conn) return reply({ ok: false, logs: [], error: { message: 'The Figma plugin disconnected before the request reached it.' } });
    const timeoutMs = Number(msg.timeoutMs) || 60_000;
    const id = typeof msg.id === 'string' && msg.id && !this.emulateLegacyHost ? msg.id : randomUUID();
    try {
      const { result, logs } = await this.requestIn(conn, id, method, method === 'execute' ? { timeoutMs, ...params } : params, timeoutMs);
      reply({ ok: true, result, logs, plugin: conn.info });
    } catch (err) {
      reply({ ok: false, logs: (err as any).logs ?? [], jobId: (err as any).jobId, error: { message: errorMessage(err), stack: (err as any).pluginStack } });
    }
  }

  /** Tell relay peers which plugins are connected; they need the list for list() and hasFile(). */
  private announce() {
    if (!this.peers.size) return;
    const msg = JSON.stringify({ type: 'plugins', plugins: this.peerList() });
    for (const peer of this.peers) if (peer.readyState === WebSocket.OPEN) peer.send(msg);
  }

  private sweep() {
    for (const conn of this.connections.values()) {
      if (!conn.alive) {
        conn.ws.terminate();
        continue;
      }
      conn.alive = false;
      conn.ws.ping();
    }
  }

  get mode(): BridgeMode {
    if (this.wss) return 'host';
    if (this.relay) return 'relay';
    return 'waiting';
  }

  get listening(): boolean {
    return Boolean(this.wss);
  }

  /** The port of the instance this one relays through, in relay mode. */
  get relayPort(): number | undefined {
    return this.relay?.port;
  }

  list(): PluginInfo[] {
    if (this.relay) return this.relay.plugins.map((p) => ({ ...p, ...(this.probed.get(p.connectionId) ?? {}) }));
    return [...this.connections.values()].map((c) => c.info);
  }

  /** Behind an older host, ask each plugin for its version, features and visibility so list() can show them. */
  async refreshPlugins(): Promise<void> {
    const relay = this.relay;
    if (!relay || relay.features.includes('call')) return;
    // Visibility changes, so ask again each time.
    await Promise.all(relay.plugins.filter((p) => p.features === undefined).map((p) => this.probe(relay, p, true)));
  }

  /** The plugin list sent to relay peers. */
  private peerList(): PluginInfo[] {
    const list = this.list();
    if (!this.emulateLegacyHost) return list;
    return list.map((p) => Object.fromEntries(LEGACY_FIELDS.filter((k) => k in p).map((k) => [k, p[k]])) as unknown as PluginInfo);
  }

  /** True when a plugin is connected that is known (or, with a single connection, assumed) to be in fileKey. */
  hasFile(fileKey?: string): boolean {
    return Boolean(this.find(fileKey));
  }

  /** The plugin connection that requests for fileKey go to, if any. */
  find(fileKey?: string): PluginInfo | undefined {
    try {
      return this.pick(fileKey);
    } catch {
      return undefined;
    }
  }

  /** The plugin connection that requests for fileKey go to; throws a BridgeError that says why there is none. */
  pick(fileKey?: string): PluginInfo {
    if (this.mode === 'waiting') {
      throw new BridgeError(
        this.secret
          ? `The plugin bridge is not connected: ports ${this.ports.join(', ')} are all in use and none of them accepted this session as a relay (instances from an older figma-mcp build cannot relay). It keeps retrying; restart or close one of the other sessions to free a port.`
          : `The plugin bridge is not listening (ports ${this.ports.join(', ')} are all in use or the bridge is disabled).`,
      );
    }
    const plugins = this.list();
    if (plugins.length === 0) {
      throw new BridgeError(
        'No Figma plugin is connected. In the Figma desktop app, open the file and run Plugins > Development > "Figma MCP Bridge" (import plugin/manifest.json once first).',
      );
    }
    if (fileKey) {
      const exact = plugins.find((p) => p.fileKey === fileKey);
      if (exact) return exact;
      const unknown = plugins.filter((p) => !p.fileKey);
      if (unknown.length === 1 && plugins.length === 1) return unknown[0];
      const open = plugins.map((p) => `"${p.fileName}" (${p.fileKey ?? 'key unknown'})`).join(', ');
      throw new BridgeError(`No connected plugin is running in file ${fileKey}. Plugins are open in: ${open}. Run the plugin in the target file.`);
    }
    if (plugins.length === 1) return plugins[0];
    throw new BridgeError('Several Figma files have the plugin open; pass fileKey to choose one.');
  }

  /** Run JavaScript in the plugin's main thread with the `figma` global in scope. */
  async execute(fileKey: string | undefined, code: string, timeoutMs: number, opts: ExecuteOptions = {}): Promise<ExecuteResult & { id?: string }> {
    const params: Record<string, unknown> = { code, timeoutMs };
    if (opts.exclusive === false) params.exclusive = false;
    if (opts.description) params.description = opts.description;
    if (opts.storage && Object.keys(opts.storage).length) params.storage = opts.storage;
    return this.request(fileKey, 'execute', params, timeoutMs, opts.id);
  }

  /**
   * Send one request to the plugin open in fileKey. timeoutMs is how long the plugin may take; the
   * reply gets a little longer to arrive. Methods other than plain "execute" need the plugin
   * feature that provides them. `id` in the result is the plugin's job ID when it is known; `id` in
   * the arguments chooses it (an older host replaces it with its own).
   */
  async request(
    fileKey: string | undefined,
    method: string,
    params: Record<string, unknown>,
    timeoutMs: number,
    id: string = randomUUID(),
  ): Promise<ExecuteResult & { id?: string }> {
    let plugin = this.pick(fileKey);
    if (this.relay && !this.relay.features.includes('call') && plugin.features === undefined) plugin = await this.probe(this.relay, plugin);
    if (method === 'upload') this.requireFeature(plugin, 'upload', 'uploads');
    else if (method !== 'execute') this.requireFeature(plugin, 'jobs', 'job tracking');
    else if (params.storage) this.requireFeature(plugin, 'storage', 'helper libraries (libs)');
    if (this.relay) {
      const { jobId, ...res } = await this.requestViaRelay(this.relay, plugin, id, method, params, timeoutMs);
      return { id: jobId, ...res };
    }
    const conn = this.connections.get(plugin.connectionId)!;
    return { id, ...(await this.requestIn(conn, id, method, params, timeoutMs)), plugin: conn.info };
  }

  /**
   * A host from an older build lists plugins without their version and features. Ask the plugin
   * itself, with plain code the old host can pass on, and remember the answer for this connection.
   */
  private async probe(relay: Relay, plugin: PluginInfo, fresh = false): Promise<PluginInfo> {
    const known = this.probed.get(plugin.connectionId);
    if (known && !fresh) return { ...plugin, ...known };
    const code =
      "return typeof mcp !== 'undefined' && mcp && mcp.call ? { version: mcp.version, features: mcp.features, visible: typeof mcp.visible === 'boolean' ? mcp.visible : undefined } : { features: [] };";
    try {
      const { result } = await this.sendViaRelay(relay, plugin, randomUUID(), 'execute', { code }, 15_000, false);
      const info = result as { version?: string; features?: string[]; visible?: boolean };
      const entry = {
        version: info?.version,
        features: Array.isArray(info?.features) ? info.features.map(String) : [],
        visible: typeof info?.visible === 'boolean' ? info.visible : undefined,
      };
      this.probed.set(plugin.connectionId, entry);
      return { ...plugin, ...entry };
    } catch (err) {
      this.log(`could not ask the plugin in "${plugin.fileName}" for its version: ${errorMessage(err)}`);
      return { ...plugin, features: [] };
    }
  }

  private requireFeature(plugin: PluginInfo, feature: string, what: string) {
    if (pluginHas(plugin, feature)) return;
    throw new BridgeError(
      `The Figma MCP Bridge plugin open in "${plugin.fileName}" is an older build without ${what}. In Figma, close the plugin and run it again (Plugins > Development > Figma MCP Bridge) to load the new version.`,
    );
  }

  /** `id` is the plugin's job ID when the plugin knows the request by it, else undefined. */
  private timeoutError(id: string | undefined, method: string, plugin: PluginInfo, timeoutMs: number): BridgeError {
    let hint = '';
    if (method === 'execute' && pluginHas(plugin, 'jobs')) {
      hint = id
        ? ` The code may still be queued or running in the plugin as job ${id}: check it with get_job (jobId "${id}") before re-running anything.`
        : ' The code may still be queued or running in the plugin: list recent jobs with get_job (no jobId) before re-running anything.';
    }
    return bridgeError(`The plugin did not reply within ${Math.round(timeoutMs / 1000)}s.${hint}`, [], undefined, id && hint ? id : undefined);
  }

  private requestIn(conn: Connection, id: string, method: string, params: Record<string, unknown>, timeoutMs: number): Promise<{ result: unknown; logs: string[] }> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        conn.pending.delete(id);
        reject(this.timeoutError(id, method, conn.info, timeoutMs));
      }, timeoutMs + 2_000);
      conn.pending.set(id, { resolve, reject, timer });
      conn.ws.send(JSON.stringify({ type: 'request', id, method, params }));
    });
  }

  /**
   * Send a request through the host this instance relays through. A current host passes any
   * method on ("call"). An older host passes on plain code only, so a request for a current
   * plugin is wrapped as `return await mcp.call(method, params)` and unwrapped here; with an old
   * plugin as well, only plain code can go.
   */
  private async requestViaRelay(
    relay: Relay,
    plugin: PluginInfo,
    id: string,
    method: string,
    params: Record<string, unknown>,
    timeoutMs: number,
  ): Promise<ExecuteResult & { jobId?: string }> {
    if (relay.features.includes('call')) return { ...(await this.sendViaRelay(relay, plugin, id, method, params, timeoutMs, true)), jobId: id };
    if (pluginHas(plugin, 'mcpCall')) {
      const wrapped = `return await mcp.call(${JSON.stringify(method)}, ${JSON.stringify(params)});`;
      const res = await this.sendViaRelay(relay, plugin, id, 'execute', { code: wrapped }, timeoutMs, false);
      const out = res.result as { __mcpCall?: boolean; jobId?: string; payload?: { ok: boolean; result?: unknown; logs?: string[]; error?: { message?: string; stack?: string } } };
      if (!out?.__mcpCall || !out.payload) throw new BridgeError('The plugin returned an unexpected reply to a relayed request.');
      const logs = Array.isArray(out.payload.logs) ? out.payload.logs.map(String) : [];
      if (!out.payload.ok) throw bridgeError(out.payload.error?.message ?? 'Plugin reported an error', logs, out.payload.error?.stack, out.jobId);
      return { result: out.payload.result, logs, plugin: res.plugin ?? plugin, jobId: out.jobId };
    }
    if (method === 'execute' && !params.storage) return this.sendViaRelay(relay, plugin, id, 'execute', { code: params.code }, timeoutMs, false);
    throw new BridgeError(
      `The Figma MCP Bridge plugin open in "${plugin.fileName}" is an older build. In Figma, close the plugin and run it again (Plugins > Development > Figma MCP Bridge) to load the new version.`,
    );
  }

  /** One message to the host. `knowsId`: whether the plugin will know the request by `id`. */
  private sendViaRelay(relay: Relay, plugin: PluginInfo, id: string, method: string, params: Record<string, unknown>, timeoutMs: number, knowsId: boolean): Promise<ExecuteResult> {
    return new Promise((resolve, reject) => {
      // Longer than the host's own timeout, so the host's more specific error arrives first.
      const timer = setTimeout(() => {
        relay.pending.delete(id);
        reject(this.timeoutError(knowsId ? id : undefined, method, plugin, timeoutMs));
      }, timeoutMs + 5_000);
      relay.pending.set(id, { resolve, reject, timer, knowsId });
      const msg = relay.features.includes('call')
        ? { type: 'call', id, connectionId: plugin.connectionId, method, params, timeoutMs }
        : { type: 'execute', id, connectionId: plugin.connectionId, code: params.code, timeoutMs };
      relay.ws.send(JSON.stringify(msg));
    });
  }
}
