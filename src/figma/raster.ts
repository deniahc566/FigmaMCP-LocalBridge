import { createRequire } from 'node:module';
import type { ResvgRenderOptions } from '@resvg/resvg-js';
import { errorMessage } from '../util.js';

/**
 * Figma desktop stops rendering while its window is hidden, minimized or covered, or the file sits in
 * a background tab, and image exports then hang. SVG exports do not need the renderer, so while Figma
 * is not rendering the plugin (feature "svgRender") answers a PNG/JPG export with an SVG export in
 * this stand-in, and the server draws it to PNG with resvg. Text is exported as outlines, so no fonts
 * are needed; effects SVG cannot express (background blur, some blend modes) may look different.
 */
export interface SvgRender {
  __mcpRender: 'svg';
  /** The format the caller asked for (PNG or JPG). The drawing is always PNG. */
  requested?: string;
  /** The export constraint the caller passed, applied when drawing. */
  constraint?: { type?: string; value?: number } | null;
  svg: { __type: 'Uint8Array'; base64: string } | string;
}

export const SVG_RENDER_NOTE =
  'drawn from an SVG export because Figma is not rendering (window hidden, minimized or covered, or the file is in a background tab); background blur and some blend modes may look different';

export function isSvgRender(v: unknown): v is SvgRender {
  return Boolean(v) && typeof v === 'object' && (v as { __mcpRender?: unknown }).__mcpRender === 'svg';
}

type Resvg = typeof import('@resvg/resvg-js');
let resvg: Resvg | undefined;

/** resvg is a native module: load it on first use, so a missing binary only affects hidden renders. */
function loadResvg(): Resvg {
  if (!resvg) {
    try {
      resvg = createRequire(import.meta.url)('@resvg/resvg-js') as Resvg;
    } catch (err) {
      throw new Error(`Cannot draw the SVG export to PNG because @resvg/resvg-js failed to load (${errorMessage(err)}). Run npm install in the figma-mcp folder.`);
    }
  }
  return resvg;
}

function fitTo(constraint: SvgRender['constraint']): ResvgRenderOptions['fitTo'] {
  const value = Number(constraint?.value);
  if (!Number.isFinite(value) || value <= 0) return { mode: 'original' };
  if (constraint?.type === 'WIDTH') return { mode: 'width', value: Math.round(value) };
  if (constraint?.type === 'HEIGHT') return { mode: 'height', value: Math.round(value) };
  // Figma caps export scale at 4.
  return value === 1 ? { mode: 'original' } : { mode: 'zoom', value: Math.min(4, value) };
}

/**
 * When Figma exports SVG for an image it has not decoded yet (it was not rendering), the <image> has
 * no width/height and the pattern transform assumes a 1x1 image. Without a size, resvg (like
 * browsers) uses the image's own pixel size, blowing it up so only one corner shows; give such
 * images the unit size the transform expects. The plugin normally avoids this by asking for image
 * sizes before exporting.
 */
export function sizeUnsizedImages(svg: string): string {
  return svg.replace(/<image\b(?![^>]*\swidth=)(?![^>]*\sheight=)/g, '<image width="1" height="1"');
}

/** Draw an SVG to PNG, sized by a Figma export constraint (SCALE, WIDTH or HEIGHT). */
export function rasterizeSvg(svg: Buffer | string, constraint?: SvgRender['constraint']): { png: Buffer; width: number; height: number } {
  const { Resvg } = loadResvg();
  const source = sizeUnsizedImages(typeof svg === 'string' ? svg : svg.toString('utf8'));
  const image = new Resvg(source, { fitTo: fitTo(constraint) }).render();
  return { png: Buffer.from(image.asPng()), width: image.width, height: image.height };
}

/** Draw a stand-in the plugin returned. */
export function rasterizeSvgRender(r: SvgRender): { png: Buffer; width: number; height: number } {
  const svg = typeof r.svg === 'string' ? r.svg : Buffer.from(r.svg?.base64 ?? '', 'base64');
  if (!svg.length) throw new Error('The plugin returned an empty SVG export.');
  return rasterizeSvg(svg, r.constraint);
}
