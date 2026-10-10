import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { transform } from 'esbuild';

const source = await readFile(new URL('../src/abstractions/modelRenderScheduler.ts', import.meta.url), 'utf8');
const { code } = await transform(source, { loader: 'ts', format: 'esm' });
const { ModelRenderScheduler } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

function fixture(animated = false) {
	const frames = new Map();
	let id = 0, renders = 0;
	const scheduler = new ModelRenderScheduler(
		callback => { frames.set(++id, callback); return id; },
		id => frames.delete(id),
		() => renders++,
		() => animated,
	);
	return { scheduler, frames, renders: () => renders, tick: () => {
		const frame = frames.entries().next().value;
		if (frame) { frames.delete(frame[0]); frame[1](); }
	} };
}

test('stationary models draw once and coalesce model, texture and resize invalidations', () => {
	const f = fixture();
	f.scheduler.setVisible(true);
	f.scheduler.invalidate();
	f.scheduler.invalidate();
	assert.equal(f.frames.size, 1);
	f.tick();
	assert.equal(f.renders(), 1);
	assert.equal(f.frames.size, 0);
	f.scheduler.invalidate();
	f.tick();
	assert.equal(f.renders(), 2);
	assert.equal(f.frames.size, 0);
});

test('animated models cancel off-screen work and resume on visibility', () => {
	const f = fixture(true);
	f.scheduler.setVisible(true);
	f.tick();
	assert.equal(f.frames.size, 1);
	f.scheduler.setVisible(false);
	assert.equal(f.frames.size, 0);
	f.scheduler.invalidate();
	assert.equal(f.frames.size, 0);
	f.scheduler.setVisible(true);
	f.tick();
	assert.equal(f.renders(), 2);
	assert.equal(f.frames.size, 1);
});

test('stationary content completed while hidden appears when revealed', () => {
	const f = fixture();
	f.scheduler.invalidate();
	assert.equal(f.frames.size, 0);
	f.scheduler.setVisible(true);
	f.tick();
	assert.equal(f.renders(), 1);
	f.scheduler.setVisible(false);
	f.scheduler.setVisible(true);
	f.tick();
	assert.equal(f.renders(), 2);
});

test('unload cancels frames and late callbacks cannot restart rendering', () => {
	const f = fixture(true);
	f.scheduler.setVisible(true);
	const queued = [...f.frames.values()][0];
	f.scheduler.dispose();
	assert.equal(f.frames.size, 0);
	queued();
	f.scheduler.invalidate();
	f.scheduler.setVisible(true);
	assert.equal(f.renders(), 0);
	assert.equal(f.frames.size, 0);
});
