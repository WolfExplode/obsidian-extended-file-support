import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { wasmPlugin } from '../esbuild.wasm.mjs';

const { outputFiles: [bundle] } = await build({
	stdin: {
		contents: 'export * from "./jxlDecode"; export * from "./jxlHeader";',
		resolveDir: fileURLToPath(new URL('../src/decoding', import.meta.url)),
	},
	bundle: true, write: false, format: 'esm', platform: 'node', plugins: [wasmPlugin],
});
const { decodeJXL, isPlainSRGB } = await import(`data:text/javascript;base64,${Buffer.from(bundle.contents).toString('base64')}`);

const file = base64 => Uint8Array.from(Buffer.from(base64, 'base64'));
// 3x2 pixels, lossless. The first has transparency.
const FILE = file('/woIQLASCBAQAMAASxiLFVJcWrf5THzVnr6uIoIgqzy6gBQAMvlA3fl2srPx8XPxvRefV33W26cdIMYF');
const IN_CONTAINER = file('AAAADEpYTCANCocKAAAAFGZ0eXBqeGwgAAAAAGp4bCAAAABEanhsY/8KCECwEggQEADAAEsYixVSXFq3+Ux81Z6+riKCIKs8uoAUADL5QN35drKz8fFz8b0Xn1d91tunHSDGBQ==');
const TEN_BITS = file('/woIQBQJCAQBAIQASxiLFVJsgNvYuU6nGrQ60ekCIQCQ39/rwElBDRCWmpoA');
const DISPLAY_P3 = file('/woIQBCQyY0IBAEAcABLGIsVUlzQ4wAAAgIgll4gBAD8T/Uk6iHGamgE');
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

test('reads a file wrapped in a container', async () => {
	assert.ok(isPlainSRGB(IN_CONTAINER));
	assert.deepEqual([...(await decodeJXL(IN_CONTAINER.buffer)).rgba], PIXELS);
});

test('scales samples of more than 8 bits', async () => {
	assert.ok(isPlainSRGB(TEN_BITS));
	const { rgba } = await decodeJXL(TEN_BITS.buffer);
	assert.deepEqual([...rgba.slice(0, 12)], PIXELS.slice(0, 12));
	assert.deepEqual([...rgba.slice(16, 20)], PIXELS.slice(16, 20));
});

test('converts other color spaces to sRGB', async () => {
	assert.equal(isPlainSRGB(DISPLAY_P3), false);
	const { rgba } = await decodeJXL(DISPLAY_P3.buffer);
	// More saturated in sRGB than its Display P3 numbers.
	assert.ok(rgba[16] > 200 && rgba[18] < 50, [...rgba].join());
});
