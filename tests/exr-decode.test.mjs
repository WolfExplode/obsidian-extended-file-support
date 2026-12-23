import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { outputFiles: [bundle] } = await build({
	stdin: {
		contents: 'export * from "src/abstractions/hdrTonemap"; export * from "src/decoding/exrDecode";',
		resolveDir: fileURLToPath(new URL('..', import.meta.url)),
	},
	bundle: true, write: false, format: 'esm', platform: 'node',
});
const { tonemapLinearFloatToRGBA, tonemapLinearHalfToRGBA, decodeEXR } = await import(`data:text/javascript;base64,${Buffer.from(bundle.contents).toString('base64')}`);

function fromHalf(half) {
	const sign = half >> 15 ? -1 : 1, exponent = (half >> 10) & 31, fraction = (half & 1023) / 1024;
	if (exponent === 31) return fraction ? NaN : sign * Infinity;
	return sign * (exponent ? 2 ** (exponent - 15) * (1 + fraction) : 2 ** -14 * fraction);
}

test('every half float shows as the float it stands for', () => {
	const halves = new Uint16Array(65536 * 4);
	for (let i = 0; i < 65536; i++) halves.fill(i, i * 4, i * 4 + 4);
	const floats = Float32Array.from(halves, fromHalf);
	for (const flip of [false, true]) {
		assert.ok(Buffer.from(tonemapLinearHalfToRGBA(halves, 256, 256, flip)).equals(Buffer.from(tonemapLinearFloatToRGBA(floats, 256, 256, flip))));
	}
	const gray = halves.filter((_, i) => i % 4 === 0);
	assert.ok(Buffer.from(tonemapLinearHalfToRGBA(gray, 256, 256, true)).equals(Buffer.from(tonemapLinearFloatToRGBA(Float32Array.from(gray, fromHalf), 256, 256, true))));
});

/** An uncompressed EXR file of 2x1 RGB pixels, as half or full floats. */
function exr(half, pixels) {
	const parts = [];
	const int = value => { const b = Buffer.alloc(4); b.writeInt32LE(value); return b; };
	const text = value => Buffer.from(`${value}\0`);
	const attribute = (name, type, data) => parts.push(text(name), text(type), int(data.length), data);
	parts.push(int(20000630), int(2));
	attribute('compression', 'compression', Buffer.from([0]));
	attribute('channels', 'chlist', Buffer.concat([...['B', 'G', 'R'].flatMap(name => [text(name), int(half ? 1 : 2), int(0), int(1), int(1)]), Buffer.from([0])]));
	const box = Buffer.concat([int(0), int(0), int(1), int(0)]);
	attribute('dataWindow', 'box2i', box);
	attribute('displayWindow', 'box2i', box);
	attribute('lineOrder', 'lineOrder', Buffer.from([0]));
	parts.push(Buffer.from([0]));
	const offset = Buffer.alloc(8);
	offset.writeUInt32LE(Buffer.concat(parts).length + 8);
	const data = Buffer.concat(pixels.map(half
		? value => { const b = Buffer.alloc(2); b.writeUInt16LE(value); return b; }
		: value => { const b = Buffer.alloc(4); b.writeFloatLE(fromHalf(value)); return b; }));
	return Uint8Array.from(Buffer.concat([...parts, offset, int(0), int(data.length), data])).buffer;
}

test('half and full float files look the same', () => {
	const pixels = [0x3c00, 0x0000, 0x3800, 0x3400, 0x4400, 0xb800]; // B B G G R R
	const half = decodeEXR(exr(true, pixels)), full = decodeEXR(exr(false, pixels));
	assert.deepEqual([half.width, half.height], [2, 1]);
	assert.deepEqual([...half.rgba], [...full.rgba]);
	assert.deepEqual([...half.rgba], [255, 187, 255, 255, 0, 137, 0, 255]);
});
