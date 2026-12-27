import assert from 'node:assert/strict';
import test from 'node:test';
import { bindEditorWorkflow, editorRunner } from '../../admin-ui/src/core/editor-workflow.ts';

test('validate, block, serialize submissions and discard stale results', async () => {
	const form = new EventTarget();
	const button = new EventTarget();
	let busy = false;
	let saves = 0;
	let blocked = 0;
	let shown = 0;
	let notice;
	let release;
	const run = editorRunner({
		setAttribute() { busy = true; },
		removeAttribute() { busy = false; },
	}, message => { notice = message; });
	bindEditorWorkflow(form, {
		run, validateButton: button, prepare: () => ({ id: 1 }),
		validate: () => new Promise(resolve => { release = resolve; }),
		save: async () => { saves++; },
		blocked: () => { blocked++; },
		reveal: () => { shown++; },
	});
	const tick = () => new Promise(resolve => setImmediate(resolve));
	const submit = () => form.dispatchEvent(new Event('submit'));
	submit();
	const first = release;
	submit();
	assert.equal(release, first);
	release(true);
	await tick();
	assert.equal(saves, 1);
	assert.equal(busy, false);
	submit();
	release(false);
	await tick();
	assert.equal(blocked, 1);
	button.dispatchEvent(new Event('click'));
	release(true);
	await tick();
	assert.equal(shown, 2);
	assert.equal(saves, 1);
	submit();
	form.dispatchEvent(new Event('input'));
	release(true);
	await tick();
	assert.match(notice, /changed/);
	assert.equal(busy, false);
	assert.equal(saves, 1);
	submit();
	release(true);
	await tick();
	assert.equal(saves, 2);
});
