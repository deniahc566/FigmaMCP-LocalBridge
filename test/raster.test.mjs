// Drawing SVG exports to PNG, used for renders while Figma is hidden.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSvgRender, rasterizeSvg, rasterizeSvgRender, sizeUnsizedImages } from '../dist/figma/raster.js';

const size = (png) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });
const box = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#0A66FF"/></svg>`;

test('export constraints size the drawing like Figma exports', () => {
  assert.deepEqual(size(rasterizeSvg(box(100, 50)).png), { width: 100, height: 50 });
  assert.deepEqual(size(rasterizeSvg(box(100, 50), { type: 'SCALE', value: 2 }).png), { width: 200, height: 100 });
  assert.deepEqual(size(rasterizeSvg(box(100, 50), { type: 'SCALE', value: 10 }).png), { width: 400, height: 200 }, 'scale is capped at 4');
  assert.deepEqual(size(rasterizeSvg(box(100, 50), { type: 'WIDTH', value: 300 }).png), { width: 300, height: 150 });
  assert.deepEqual(size(rasterizeSvg(box(100, 50), { type: 'HEIGHT', value: 25 }).png), { width: 50, height: 25 });
});

test('images Figma exported without a size are drawn at the unit size its transform assumes', () => {
  // A 4x2 image, half red and half blue, filling a 40x20 rect through an objectBoundingBox pattern.
  const half = rasterizeSvg('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="2"><rect width="2" height="2" fill="red"/><rect x="2" width="2" height="2" fill="blue"/></svg>').png;
  const svg = (attrs) =>
    `<svg width="40" height="20" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><rect width="40" height="20" fill="url(#p)"/><defs><pattern id="p" patternContentUnits="objectBoundingBox" width="1" height="1"><use xlink:href="#i"/></pattern><image id="i"${attrs} preserveAspectRatio="none" xlink:href="data:image/png;base64,${half.toString('base64')}"/></defs></svg>`;
  assert.equal(sizeUnsizedImages(svg('')), svg(' width="1" height="1"').replace('<image id="i" width="1" height="1"', '<image width="1" height="1" id="i"'));
  assert.equal(sizeUnsizedImages(svg(' width="4" height="2"')), svg(' width="4" height="2"'), 'sized images are left alone');
  assert.deepEqual(rasterizeSvg(svg('')).png, rasterizeSvg(svg(' width="1" height="1"')).png);
});

test('a plugin stand-in is recognised and drawn with its constraint', () => {
  const standIn = { __mcpRender: 'svg', requested: 'JPG', constraint: { type: 'SCALE', value: 3 }, svg: { __type: 'Uint8Array', base64: Buffer.from(box(10, 20)).toString('base64') } };
  assert.ok(isSvgRender(standIn));
  assert.ok(!isSvgRender({ __type: 'Uint8Array', base64: '' }));
  const { png, width, height } = rasterizeSvgRender(standIn);
  assert.deepEqual([width, height], [30, 60]);
  assert.deepEqual(size(png), { width: 30, height: 60 });
  assert.throws(() => rasterizeSvgRender({ __mcpRender: 'svg', svg: { __type: 'Uint8Array', base64: '' } }), /empty SVG/);
});
