import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { transform } from 'esbuild';

const source = await readFile(new URL('../src/decoding/pureRefPreview.ts', import.meta.url), 'utf8');
const { code } = await transform(source, { loader: 'ts', format: 'esm' });
const { readPureRefPreview } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

const PNG = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], IEND = [0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82];
const JPEG = [0xFF, 0xD8, 0xFF], EOI = [0xFF, 0xD9];
const MB = 1024 * 1024;

function file(size, parts) {
	const bytes = new Uint8Array(size);
	for (const [at, data] of parts) bytes.set(data, at);
	return bytes;
}
/** Hands out the file in chunks and counts them. */
function stream(bytes, chunk = 64 * 1024) {
	const state = { read: 0 };
	state.body = new ReadableStream({ pull(controller) {
		if (state.read >= bytes.length) return controller.close();
		controller.enqueue(bytes.slice(state.read, state.read + chunk));
		state.read += chunk;
	} });
	return state;
}

test('returns the preview without reading the rest of the file', async () => {
	const bytes = file(40 * MB, [[100, PNG], [3000, IEND], [5000, JPEG], [6000, EOI]]);
	const s = stream(bytes);
	const preview = await readPureRefPreview(s.body);
	assert.equal(preview.mimeType, 'image/png');
	assert.deepEqual(preview.data, bytes.slice(100, 3008));
	assert.ok(s.read < 2 * MB, `read ${s.read}`);
});

test('keeps reading until a large preview is complete', async () => {
	const bytes = file(12 * MB, [[50, JPEG], [5 * MB, EOI]]);
	const preview = await readPureRefPreview(stream(bytes).body);
	assert.equal(preview.mimeType, 'image/jpeg');
	assert.deepEqual(preview.data, bytes.slice(50, 5 * MB + 2));
});

test('without an end marker, stops at the next image or the end of the file', async () => {
	const next = file(3 * MB, [[10, PNG], [2 * MB, PNG]]);
	assert.equal((await readPureRefPreview(stream(next).body)).data.length, 2 * MB - 10);
	const last = file(2000, [[10, PNG]]);
	assert.equal((await readPureRefPreview(stream(last).body)).data.length, 1990);
});

test('returns null for a file without images', async () => {
	assert.equal(await readPureRefPreview(stream(new Uint8Array(3 * MB)).body), null);
	assert.equal(await readPureRefPreview(stream(new Uint8Array(2)).body), null);
});
