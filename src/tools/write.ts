import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import type { PluginInfo } from '../bridge/server.js';
import { isSvgRender, rasterizeSvgRender, SVG_RENDER_NOTE } from '../figma/raster.js';
import { errorMessage } from '../util.js';
import { BatchJobs, batchJobSummary, registerBatchTool, waitFor, type BatchJob } from './batch.js';
import { fail, guarded, image, sniffFormat, target, text, toolName, type ToolDeps } from './common.js';

const MAX_RESULT_CHARS = 100_000;
const MAX_IMAGES = 5;

/**
 * Pull exported bytes (e.g. `return await node.exportAsync()`) out of the result so PNG/JPEG come
 * back as viewable images and SVG as text, instead of a wall of base64. PNG/JPG exports made while
 * Figma was not rendering arrive as SVG stand-ins and are drawn to PNG here.
 */
function extractImages(value: unknown, images: { data: string; mimeType: string }[]): unknown {
  if (Array.isArray(value)) return value.map((v) => extractImages(v, images));
  if (!value || typeof value !== 'object') return value;
  if (isSvgRender(value)) {
    if (images.length >= MAX_IMAGES) return { format: 'png', note: `not returned: at most ${MAX_IMAGES} images per call` };
    try {
      const { png, width, height } = rasterizeSvgRender(value);
      images.push({ data: png.toString('base64'), mimeType: 'image/png' });
      return { __type: 'Uint8Array', byteLength: png.byteLength, format: 'png', width, height, note: `returned as image #${images.length}, ${SVG_RENDER_NOTE}` };
    } catch (err) {
      return { format: 'png', error: errorMessage(err) };
    }
  }
  const v = value as Record<string, unknown>;
  if (v.__type === 'Uint8Array' && typeof v.base64 === 'string') {
    const bytes = Buffer.from(v.base64, 'base64');
    const fmt = sniffFormat(bytes);
    if ((fmt === 'png' || fmt === 'jpeg') && images.length < MAX_IMAGES) {
      images.push({ data: v.base64, mimeType: `image/${fmt}` });
      return { __type: 'Uint8Array', byteLength: v.byteLength, format: fmt, note: `returned as image #${images.length}` };
    }
    if (fmt === 'svg') return { __type: 'Uint8Array', byteLength: v.byteLength, format: 'svg', svg: bytes.toString('utf8') };
    return v;
  }
  return Object.fromEntries(Object.entries(v).map(([k, val]) => [k, extractImages(val, images)]));
}

/**
 * The tool content for a value the plugin code returned, with its console output. A batch passes
 * one `images` list for all its jobs, so the image cap holds per tool call.
 */
function resultContent(
  result: unknown,
  logs: string[],
  footer: string,
  images: { data: string; mimeType: string }[] = [],
  maxChars = MAX_RESULT_CHARS,
): CallToolResult['content'] {
  const first = images.length;
  const cleaned = extractImages(result, images);
  let body = cleaned === null || cleaned === undefined ? 'null' : JSON.stringify(cleaned, null, 2);
  if (body.length > maxChars) body = `${body.slice(0, maxChars)}\n… (truncated; return less data)`;
  const content: CallToolResult['content'] = [text(body)];
  if (logs.length) content.push(text(`console:\n${logs.join('\n')}`));
  content.push(text(footer));
  for (const img of images.slice(first)) content.push(image(img.data, img.mimeType));
  return content;
}

function errorText(message: string, stack: string | undefined, logs: string[]): string {
  const parts = [`Error: ${message}`];
  if (stack) parts.push(stack.split('\n').slice(0, 6).join('\n'));
  if (logs.length) parts.push(`console:\n${logs.join('\n')}`);
  return parts.join('\n\n');
}

function ranIn(plugin: PluginInfo | undefined): string {
  if (!plugin) return '';
  return ` in "${plugin.fileName}"${plugin.pageName ? `, page "${plugin.pageName}"` : ''}`;
}

/** get_job's answer for a job of a use_figma_batch call, from this session's registry. */
function batchJobContent(job: BatchJob): CallToolResult {
  const status = text(JSON.stringify(batchJobSummary(job), null, 2));
  const outcome = job.outcome;
  if (!outcome) {
    const where = job.status === 'queued' ? ' It waits in this session behind earlier jobs of its batch for the same file.' : '';
    return { content: [status, text(`Job ${job.id} has not finished yet.${where} Check again later (waitMs lets this call wait for it). Do not run the same code again meanwhile.`)] };
  }
  if (outcome.dropped) {
    return { content: [status, text(`Job ${job.id} ${outcome.ok ? 'finished' : 'failed'}, but its result is no longer kept (this session keeps the results of the last 50 batch jobs). Inspect the file instead.`)] };
  }
  if (!outcome.ok) return { isError: true, content: [status, text(errorText(outcome.error?.message ?? 'Unknown error', outcome.error?.stack, outcome.logs))] };
  return { content: [status, ...resultContent(outcome.result, outcome.logs, `Job ${job.id} ran${ranIn(job.plugin)}.`)] };
}

export function registerWriteTools(server: McpServer, deps: ToolDeps) {
  const useFigma = toolName(deps.config.toolPrefix, 'use_figma');
  const useFigmaBatch = toolName(deps.config.toolPrefix, 'use_figma_batch');
  const getJob = toolName(deps.config.toolPrefix, 'get_job');
  const batches = new BatchJobs();

  server.registerTool(
    useFigma,
    {
      title: 'Use Figma',
      description: [
        'Create, edit, inspect or sync anything in a Figma file by running JavaScript against the Figma Plugin API: frames, components, variants, variables, styles, text, auto layout, images and whole screens. Works in design files and FigJam boards.',
        'Requires the companion "Figma MCP Bridge" plugin to be running in the target file in the Figma desktop app.',
        'The code runs as the body of an async function with `figma` in scope. Use `return` to send JSON-serializable data back (nodes are returned as {id, name, type}; bytes from exportAsync come back as images). A single expression is returned automatically. console.log output is captured.',
        'Calls run one at a time, in the order they arrive, and each is one undo step. If a call times out its code keeps running in Figma: read the result with ' +
          `${getJob} instead of running it again. Write code so that re-running it is safe (skip nodes that already exist by name).`,
        '`libs` loads helper libraries from the library folder (listed by whoami): `await figma.clientStorage.getAsync(name)` returns them, as it did when they lived in clientStorage, and so does `mcp.libs[name]`. A library is a .js/.txt file (a string, e.g. a function body to run with the AsyncFunction constructor) or a .json file (a value). Edit library files directly instead of storing code in clientStorage.',
        '`mcp.exportAsync(node, opts)` works like node.exportAsync but keeps working while Figma is not rendering (window hidden, minimized or covered, or the file in a background tab), when node.exportAsync would hang: PNG/JPG exports are then drawn from an SVG export and still come back as images when returned (inside Figma the value is a stand-in, not bytes, so check `mcp.visible` before passing it to figma.createImage); SVG exports still run; other formats fail at once with a hint. Prefer it for exports.',
        'GOTCHAS: the plugin uses dynamic page loading, so use async APIs: `await figma.getNodeByIdAsync(id)`, `await figma.setCurrentPageAsync(page)`, `await page.loadAsync()` before reading another page. Call `await figma.loadFontAsync({family, style})` before setting text; the Inter style is "Semi Bold", not "SemiBold". Append new nodes to a parent and position them, and return the IDs of what you created.',
      ].join(' '),
      inputSchema: {
        fileKey: z
          .string()
          .min(1)
          .describe('The key of the Figma file to edit (from the URL). Used to pick the right plugin connection when several files are open.'),
        code: z.string().min(1).max(50_000).describe('JavaScript to execute. Has access to the `figma` global (Figma Plugin API) and the `mcp` helper.'),
        description: z.string().max(2000).describe('A concise description of what the code aims to do.'),
        libs: z
          .array(z.string().min(1))
          .max(100)
          .optional()
          .describe('Helper libraries to load from the library folder, by name; "*" is a wildcard, e.g. ["app_lib", "app_flow_*"]. They do not count toward the 50,000-character code limit.'),
        timeoutMs: z.number().int().min(1000).max(300_000).optional().describe('Execution timeout in milliseconds. Defaults to 60000.'),
      },
      annotations: { destructiveHint: true, openWorldHint: false },
    },
    guarded(async (args) => {
      if (!deps.bridge) return fail(`The plugin bridge is disabled (FIGMA_BRIDGE=off), so ${useFigma} is unavailable.`);
      const t = target(args.fileKey);
      try {
        const storage = args.libs?.length ? await deps.libs.load(args.libs) : undefined;
        const { result, logs, plugin, id } = await deps.bridge.execute(t.fileKey, args.code, args.timeoutMs ?? deps.config.bridgeTimeoutMs, {
          description: args.description.slice(0, 200),
          storage,
        });
        return { content: resultContent(result, logs, `Ran${ranIn(plugin)}${id ? ` as job ${id}` : ''}.`) };
      } catch (err) {
        return fail(errorText(errorMessage(err), (err as { pluginStack?: string }).pluginStack, (err as { logs?: string[] }).logs ?? []));
      }
    }),
  );

  server.registerTool(
    getJob,
    {
      title: 'Get job',
      description:
        `Check a ${useFigma} or ${useFigmaBatch} job by its job ID: whether it is still queued or running, and its result or error once it has finished. ` +
        `Use it when ${useFigma} timed out or lost its connection (the error names the job ID) instead of running the same code again, which could apply the changes twice, and to collect the results of a ${useFigmaBatch} call made with wait: false. ` +
        'Without jobId, lists the recent jobs in the file (newest first). The plugin keeps the last 40 jobs, and the results of the last 10, until it is closed; this session also keeps the results of its last 50 batch jobs.',
      inputSchema: {
        fileKey: z.string().min(1).describe('The key of the Figma file the job ran in.'),
        jobId: z.string().min(1).optional().describe(`The job ID from a ${useFigma} result or error. Omit to list recent jobs.`),
        waitMs: z
          .number()
          .int()
          .min(0)
          .max(300_000)
          .optional()
          .describe('When the job has not finished, wait up to this long for it. Defaults to 0 (answer at once).'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    guarded(async (args) => {
      if (!deps.bridge) return fail(`The plugin bridge is disabled (FIGMA_BRIDGE=off), so ${getJob} is unavailable.`);
      const t = target(args.fileKey);
      const waitMs = args.waitMs ?? 0;
      // Batch jobs are answered from this session's registry, unless their reply said the plugin
      // may still be running them (a timeout or a dropped connection).
      const local = args.jobId ? batches.get(args.jobId) : undefined;
      if (local && !local.pluginJobId) {
        await waitFor(local, waitMs);
        if (!local.pluginJobId) return batchJobContent(local);
      }
      const jobId = local?.pluginJobId ?? args.jobId;
      const { result, plugin } = await deps.bridge.request(t.fileKey, 'job', { id: jobId, waitMs }, waitMs + 10_000);
      if (!args.jobId) {
        const waiting = batches.pending(t.fileKey).filter((j) => j.status === 'queued');
        const list = waiting.length ? { ...(result as object), waitingInThisSession: waiting.map(batchJobSummary) } : result;
        return { content: [text(JSON.stringify(list, null, 2))] };
      }
      const { job, outcome } = result as {
        job: { id: string; status: string; timedOut?: boolean };
        outcome: { ok: boolean; result?: unknown; logs?: string[]; error?: { message: string; stack?: string }; dropped?: boolean } | null;
      };
      const status = text(JSON.stringify(job, null, 2));
      if (!outcome) {
        return { content: [status, text(`Job ${job.id} has not finished yet. Check again later (waitMs lets this call wait for it). Do not run the same code again meanwhile.`)] };
      }
      if (outcome.dropped) {
        return { content: [status, text(`Job ${job.id} ${outcome.ok ? 'finished' : 'failed'}, but its result is no longer kept (the plugin keeps the last 10). Inspect the file instead.`)] };
      }
      if (!outcome.ok) return { isError: true, content: [status, text(errorText(outcome.error?.message ?? 'Unknown error', outcome.error?.stack, outcome.logs ?? []))] };
      return { content: [status, ...resultContent(outcome.result, outcome.logs ?? [], `Job ${job.id} ran${ranIn(plugin)}.`)] };
    }),
  );

  registerBatchTool(server, deps, batches, { resultContent, errorText, ranIn, maxResultChars: MAX_RESULT_CHARS });
}
