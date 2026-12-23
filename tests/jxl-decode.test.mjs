import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { outputFiles: [bundle] } = await build({
	entryPoints: [fileURLToPath(new URL('../src/decoding/jxlDecode.ts', import.meta.url))],
	bundle: true, write: false, format: 'esm', platform: 'node', loader: { '.wasm': 'binary' },
});
const { decodeJXL } = await import(`data:text/javascript;base64,${Buffer.from(bundle.contents).toString('base64')}`);

// 3x2 pixels, lossless, with transparency.
const FILE = Uint8Array.from(Buffer.from('/woIQLASCBAQAMAASxiLFVJcWrf5THzVnr6uIoIgqzy6gBQAMvlA3fl2srPx8XPxvRefV33W26cdIMYF', 'base64'));
const PIXELS = [
	255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255,
	10, 20, 30, 128, 200, 100, 50, 255, 255, 255, 255, 0,
];

test('decodes a JPEG XL image with transparency', async () => {
	const { width, height, rgba } = await decodeJXL(FILE.buffer);
	assert.deepEqual([width, height], [3, 2]);
	assert.deepEqual([...rgba], PIXELS);
});

test('decodes several images at once', async () => {
	const images = await Promise.all(Array.from({ length: 4 }, () => decodeJXL(FILE.buffer)));
	for (const { rgba } of images) assert.deepEqual([...rgba], PIXELS);
});

test('rejects a file that is damaged or not JPEG XL', async () => {
	await assert.rejects(decodeJXL(FILE.slice(0, FILE.length - 8).buffer), /JPEG XL/);
	await assert.rejects(decodeJXL(new TextEncoder().encode('not an image').buffer), /JPEG XL/);
});
