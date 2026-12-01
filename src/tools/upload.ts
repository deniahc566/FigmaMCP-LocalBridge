import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { errorMessage, imageSize, sniffFormat } from '../util.js';
import { fail, guarded, json, target, toolName, type ToolDeps } from './common.js';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
/** Figma's createImage refuses images larger than this on either side. */
const MAX_IMAGE_SIDE = 4096;
const UPLOAD_TIMEOUT_MS = 60_000;

export function registerUploadTools(server: McpServer, deps: ToolDeps) {
  const name = toolName(deps.config.toolPrefix, 'upload_assets');
  server.registerTool(
    name,
    {
      title: 'Upload assets',
      description:
        'Put image files from this computer into a Figma file through the companion plugin: PNG, JPEG and GIF become image fills, SVG becomes editable vector layers. ' +
        "With an asset's nodeId the image replaces that layer's fills (an SVG is placed inside that frame); without one a new layer sized to the image is created in parentId (default: the current page, to the right of existing content). " +
        'Returns the node ID and imageHash of each upload; reuse an imageHash in other fills ({type: "IMAGE", imageHash, scaleMode}) instead of uploading the same file again. ' +
        `Up to 60 files of at most ${MAX_FILE_BYTES / 1048576} MB each, and at most ${MAX_IMAGE_SIDE} px per side for bitmaps. Convert WebP and other formats to PNG first.`,
      inputSchema: {
        fileKey: z.string().min(1).describe('The key of the Figma file to upload into (from the URL).'),
        assets: z
          .array(
            z.object({
              path: z.string().min(1).describe('Absolute path of a PNG, JPEG, GIF or SVG file on this computer.'),
              nodeId: z.string().optional().describe('Layer that should get the image as its fill (for an SVG: the frame to place it in).'),
              name: z.string().optional().describe('Name for the new layer. Defaults to the file name.'),
            }),
          )
          .min(1)
          .max(60)
          .describe('The files to upload, in order.'),
        parentId: z.string().optional().describe('Frame or page for new layers when an asset has no nodeId. Defaults to the current page.'),
        scaleMode: z.enum(['FILL', 'FIT', 'CROP', 'TILE']).optional().describe('How bitmap fills scale inside their layer. Defaults to FILL.'),
      },
      annotations: { destructiveHint: true, openWorldHint: false },
    },
    guarded(async (args) => {
      if (!deps.bridge) return fail(`The plugin bridge is disabled (FIGMA_BRIDGE=off), so ${name} is unavailable.`);
      const t = target(args.fileKey);
      const results: Record<string, unknown>[] = [];
      // One request per file keeps every message well under the bridge's payload limit.
      for (const asset of args.assets) {
        const label = asset.name ?? path.basename(asset.path, path.extname(asset.path));
        try {
          const info = await stat(asset.path);
          if (!info.isFile()) throw new Error('not a file');
          if (info.size > MAX_FILE_BYTES) throw new Error(`${(info.size / 1048576).toFixed(1)} MB is over the ${MAX_FILE_BYTES / 1048576} MB limit`);
          const bytes = await readFile(asset.path);
          const format = sniffFormat(bytes);
          let params: Record<string, unknown>;
          if (format === 'svg') {
            params = { kind: 'svg', svg: bytes.toString('utf8') };
          } else if (format === 'png' || format === 'jpeg' || format === 'gif') {
            const size = imageSize(bytes, format);
            if (size && (size.width > MAX_IMAGE_SIDE || size.height > MAX_IMAGE_SIDE)) {
              throw new Error(`${size.width}×${size.height} px is larger than Figma accepts (${MAX_IMAGE_SIDE} px per side); downscale it first`);
            }
            params = { kind: 'image', base64: bytes.toString('base64'), width: size?.width, height: size?.height, scaleMode: args.scaleMode };
          } else {
            throw new Error(`unsupported format (${format === 'original' ? 'unknown' : format}); Figma takes PNG, JPEG, GIF and SVG`);
          }
          const { result } = await deps.bridge.request(
            t.fileKey,
            'upload',
            { ...params, nodeId: asset.nodeId, parentId: args.parentId, name: label, description: `upload ${label}` },
            UPLOAD_TIMEOUT_MS,
          );
          results.push({ path: asset.path, format, ok: true, ...(result as object) });
        } catch (err) {
          results.push({ path: asset.path, ok: false, error: errorMessage(err) });
          // A missing or outdated plugin fails every file the same way; stop at the first.
          if (/plugin|bridge/i.test(errorMessage(err)) && !results.some((r) => r.ok)) {
            return fail(`${args.assets.length > 1 ? 'Stopped at the first file: ' : ''}${errorMessage(err)}`);
          }
        }
      }
      const failed = results.filter((r) => !r.ok).length;
      return {
        isError: failed === results.length,
        content: [json({ uploaded: results.length - failed, failed, results })],
      };
    }),
  );
}
