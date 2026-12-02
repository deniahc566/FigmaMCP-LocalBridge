import { randomUUID } from 'node:crypto';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import type { PluginInfo } from '../bridge/server.js';
import { errorMessage } from '../util.js';
import { fail, guarded, target, text, toolName, type ToolDeps } from './common.js';

/**
 * use_figma_batch: many use_figma jobs in one tool call. MCP clients run destructive tool calls one
 * after another, so separate use_figma calls for different files never overlap; a batch does.
 *
 * Jobs for different plugin connections (files) run at the same time. Jobs for the same file run
 * one after another in the order given: each is sent when the one before it has replied, so its
 * timeout does not count the time spent waiting. Every job is kept in a BatchJobs registry, which
 * get_job reads first, so results of `wait: false` batches can be collected later.
 */

export const MAX_BATCH_JOBS = 20;
/** Batch jobs remembered for get_job, and how many of the latest finished ones keep their result. */
const MAX_KEPT = 200;
const MAX_KEPT_WITH_RESULT = 50;

export interface BatchOutcome {
  ok: boolean;
  result?: unknown;
  logs: string[];
  error?: { message: string; stack?: string };
  /** The result was let go to save memory; only ok is left. */
  dropped?: boolean;
}

export interface BatchJob {
  id: string;
  /** 1-based position in its batch. */
  index: number;
  fileKey: string;
  description: string;
  /** queued: waiting in this session behind earlier jobs for the same file. running: sent to the plugin. */
  status: 'queued' | 'running' | 'done' | 'failed';
  queuedAt: number;
  startedAt?: number;
  endedAt?: number;
  plugin?: PluginInfo;
  outcome?: BatchOutcome;
  /**
   * Set when the reply named a job the plugin may still be running (a timeout or a dropped
   * connection): get_job asks the plugin about this ID instead of answering from the registry.
   */
  pluginJobId?: string;
  done: Promise<void>;
}

/** The batch jobs this server instance started, newest last. */
export class BatchJobs {
  private jobs = new Map<string, BatchJob & { resolve: () => void }>();

  add(fields: Pick<BatchJob, 'index' | 'fileKey' | 'description'>): BatchJob {
    let resolve!: () => void;
    const done = new Promise<void>((r) => (resolve = r));
    const job = { ...fields, id: randomUUID(), status: 'queued' as const, queuedAt: Date.now(), done, resolve };
    this.jobs.set(job.id, job);
    this.trim();
    return job;
  }

  get(id: string): BatchJob | undefined {
    return this.jobs.get(id);
  }

  start(job: BatchJob) {
    job.status = 'running';
    job.startedAt = Date.now();
  }

  finish(job: BatchJob, outcome: BatchOutcome, pluginJobId?: string) {
    job.outcome = outcome;
    job.pluginJobId = pluginJobId;
    job.status = outcome.ok ? 'done' : 'failed';
    job.endedAt = Date.now();
    this.jobs.get(job.id)?.resolve();
    this.trim();
  }

  /** Unfinished batch jobs for a file, for get_job's job list. */
  pending(fileKey: string): BatchJob[] {
    return [...this.jobs.values()].filter((j) => j.fileKey === fileKey && j.endedAt === undefined);
  }

  private trim() {
    const finished = [...this.jobs.values()].filter((j) => j.endedAt !== undefined).sort((a, b) => a.endedAt! - b.endedAt!);
    let excess = this.jobs.size - MAX_KEPT;
    while (excess-- > 0 && finished.length) this.jobs.delete(finished.shift()!.id);
    for (const j of finished.slice(0, -MAX_KEPT_WITH_RESULT)) {
      if (j.outcome && !j.outcome.dropped) j.outcome = { ok: j.outcome.ok, logs: [], dropped: true };
    }
  }
}

export function batchJobSummary(job: BatchJob) {
  return {
    id: job.id,
    description: job.description,
    fileKey: job.fileKey,
    fileName: job.plugin?.fileName,
    status: job.status,
    batchIndex: job.index,
    queuedAt: new Date(job.queuedAt).toISOString(),
    waitedMs: (job.startedAt ?? job.endedAt ?? Date.now()) - job.queuedAt,
    ranMs: job.startedAt ? (job.endedAt ?? Date.now()) - job.startedAt : undefined,
  };
}

/** Wait up to waitMs for a batch job to finish. */
export async function waitFor(job: BatchJob, waitMs: number): Promise<void> {
  if (job.endedAt !== undefined || waitMs <= 0) return;
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([job.done, new Promise<void>((resolve) => (timer = setTimeout(resolve, waitMs)))]);
  clearTimeout(timer);
}

/** How write.ts renders results, shared so batch results look like use_figma's. */
export interface ResultRendering {
  resultContent(result: unknown, logs: string[], footer: string, images: { data: string; mimeType: string }[], maxChars: number): CallToolResult['content'];
  errorText(message: string, stack: string | undefined, logs: string[]): string;
  ranIn(plugin: PluginInfo | undefined): string;
  maxResultChars: number;
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)}s`;

export function registerBatchTool(server: McpServer, deps: ToolDeps, registry: BatchJobs, render: ResultRendering) {
  const batchName = toolName(deps.config.toolPrefix, 'use_figma_batch');
  const useFigma = toolName(deps.config.toolPrefix, 'use_figma');
  const getJob = toolName(deps.config.toolPrefix, 'get_job');

  const jobSchema = z.object({
    fileKey: z.string().min(1).describe('The key of the Figma file to run this job in (from the URL; a full URL is also accepted).'),
    code: z.string().min(1).max(50_000).describe(`JavaScript to execute, exactly as for ${useFigma}.`),
    description: z.string().max(2000).describe('A concise description of what the code aims to do.'),
    libs: z.array(z.string().min(1)).max(100).optional().describe(`Helper libraries to load from the library folder, as for ${useFigma}.`),
    timeoutMs: z.number().int().min(1000).max(300_000).optional().describe('Execution timeout for this job in milliseconds. Defaults to 60000.'),
  });

  server.registerTool(
    batchName,
    {
      title: 'Use Figma (batch)',
      description: [
        `Run several ${useFigma} jobs in one call, each with its own fileKey, code, description and optional libs and timeoutMs. Up to ${MAX_BATCH_JOBS} jobs.`,
        `Jobs for different files run at the same time (separate ${useFigma} calls never overlap, because tool calls that change files run one after another). Jobs for the same file run one after another, in the order given, and each is its own undo step.`,
        'One job failing does not stop the others, including later jobs for the same file: when a job depends on an earlier one, check for what it needs, or put both in one job.',
        `Returns a summary (ok, jobId, ms, fileName, error per job), then each job's result or error as ${useFigma} would. PNG/JPEG exports come back as images, at most 5 per call in all.`,
        `With wait: false it returns the job IDs at once and the jobs keep running; collect each result with ${getJob} (fileKey and jobId; waitMs makes it wait). Use that when the jobs take longer than one tool call should.`,
        `Everything in the ${useFigma} description applies to each job's code (the figma global, mcp helpers, async APIs, fonts).`,
      ].join(' '),
      inputSchema: {
        jobs: z.array(jobSchema).min(1).max(MAX_BATCH_JOBS).describe('The jobs to run. Same-file jobs keep this order.'),
        wait: z
          .boolean()
          .optional()
          .describe(`true (default): wait for every job and return the results. false: return the job IDs at once; read the results later with ${getJob}.`),
      },
      annotations: { destructiveHint: true, openWorldHint: false },
    },
    guarded(async (args) => {
      const bridge = deps.bridge;
      if (!bridge) return fail(`The plugin bridge is disabled (FIGMA_BRIDGE=off), so ${batchName} is unavailable.`);
      const wait = args.wait ?? true;
      const startedAt = Date.now();

      // Resolve every job to its plugin connection first: jobs whose file has no plugin, or whose
      // libraries cannot be loaded, fail here without running.
      const libCache = new Map<string, Promise<Record<string, unknown>>>();
      const loadLibs = (names: string[]) => {
        const key = JSON.stringify(names);
        if (!libCache.has(key)) libCache.set(key, deps.libs.load(names));
        return libCache.get(key)!;
      };
      const planned = await Promise.all(
        args.jobs.map(async (spec, i) => {
          let fileKey = spec.fileKey;
          let plugin: PluginInfo | undefined;
          let storage: Record<string, unknown> | undefined;
          let problem: string | undefined;
          try {
            fileKey = target(spec.fileKey).fileKey;
            plugin = bridge.pick(fileKey);
            if (spec.libs?.length) storage = await loadLibs(spec.libs);
          } catch (err) {
            problem = errorMessage(err);
          }
          const job = registry.add({ index: i + 1, fileKey, description: spec.description.slice(0, 200) });
          job.plugin = plugin;
          if (problem) registry.finish(job, { ok: false, logs: [], error: { message: problem } });
          return { spec, job, storage, connection: plugin?.connectionId };
        }),
      );
      libCache.clear();

      // One chain per plugin connection; the chains run at the same time.
      const chains = new Map<string, typeof planned>();
      for (const p of planned) {
        if (p.job.endedAt !== undefined || !p.connection) continue;
        const chain = chains.get(p.connection) ?? [];
        chain.push(p);
        chains.set(p.connection, chain);
      }
      const running = Promise.all(
        [...chains.values()].map(async (chain) => {
          for (const { spec, job, storage } of chain) {
            registry.start(job);
            try {
              const res = await bridge.execute(job.fileKey, spec.code, spec.timeoutMs ?? deps.config.bridgeTimeoutMs, {
                description: job.description,
                storage,
                id: job.id,
              });
              job.plugin = res.plugin ?? job.plugin;
              registry.finish(job, { ok: true, result: res.result, logs: res.logs });
            } catch (err) {
              const e = err as { pluginStack?: string; logs?: string[]; jobId?: string };
              registry.finish(job, { ok: false, logs: e.logs ?? [], error: { message: errorMessage(err), stack: e.pluginStack } }, e.jobId);
            }
          }
        }),
      );

      const jobs = planned.map((p) => p.job);
      if (!wait) {
        running.catch(() => {});
        const summary = jobs.map((j) => ({
          index: j.index,
          jobId: j.id,
          fileKey: j.fileKey,
          fileName: j.plugin?.fileName,
          description: j.description,
          status: j.status,
          ...(j.outcome?.error ? { error: j.outcome.error.message } : {}),
        }));
        const failed = jobs.filter((j) => j.status === 'failed').length;
        return {
          isError: failed === jobs.length ? true : undefined,
          content: [
            text(JSON.stringify({ started: jobs.length - failed, failed, jobs: summary }, null, 2)),
            text(
              `Jobs keep running in Figma. Collect each result with ${getJob} (its fileKey and jobId; pass waitMs to wait for it). ` +
                'Do not run the same code again meanwhile: that could apply the changes twice.',
            ),
          ],
        };
      }

      await running;
      const images: { data: string; mimeType: string }[] = [];
      const budget = Math.max(10_000, Math.floor(render.maxResultChars / jobs.length));
      const content: CallToolResult['content'] = [];
      const failed = jobs.filter((j) => !j.outcome?.ok).length;
      const fileCount = new Set(jobs.map((j) => j.fileKey)).size;
      content.push(
        text(
          JSON.stringify(
            {
              ok: jobs.length - failed,
              failed,
              files: fileCount,
              ms: Date.now() - startedAt,
              jobs: jobs.map((j) => ({
                index: j.index,
                ok: Boolean(j.outcome?.ok),
                jobId: j.id,
                ms: j.endedAt! - (j.startedAt ?? j.endedAt!),
                fileKey: j.fileKey,
                fileName: j.plugin?.fileName,
                description: j.description,
                ...(j.outcome?.error ? { error: j.outcome.error.message.split('\n')[0] } : {}),
              })),
            },
            null,
            2,
          ),
        ),
      );
      for (const j of jobs) {
        const o = j.outcome!;
        const took = seconds(j.endedAt! - (j.startedAt ?? j.endedAt!));
        content.push(text(`Job ${j.index} of ${jobs.length}: ${j.description || '(no description)'}`));
        if (o.ok) {
          content.push(...render.resultContent(o.result, o.logs, `Ran${render.ranIn(j.plugin)} as job ${j.id} in ${took}.`, images, budget));
        } else {
          const where = j.startedAt !== undefined ? ` Failed${render.ranIn(j.plugin)} as job ${j.id} after ${took}.` : ' Did not run.';
          content.push(text(`${render.errorText(o.error?.message ?? 'Unknown error', o.error?.stack, o.logs)}\n\n${where.trim()}`));
        }
      }
      return { isError: failed === jobs.length ? true : undefined, content };
    }),
  );
}
