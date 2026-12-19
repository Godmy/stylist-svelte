import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const run = (...args) =>
	spawnSync(process.execPath, ['scripts/locale-seed.mjs', ...args], { encoding: 'utf8' });

test('private or scoped seed generation cannot overwrite the public seed', () => {
	const file = 'modules/design-system/localization/data/json/translation-seed/index.json';
	const before = readFileSync(file);
	for (const args of [
		['--include-private'],
		['--root', 'modules/business/admin'],
		['--include-private', '--out', file]
	]) {
		const result = run(...args);
		assert.notEqual(result.status, 0);
		assert.match(result.stderr, /require --out pointing to a separate seed/);
	}
	assert.deepEqual(readFileSync(file), before);
});

test('a scoped catalog produces a portable seed and check mode detects a stale source', () => {
	const directory = mkdtempSync(join(tmpdir(), 'stylist-admin-seed-'));
	try {
		const catalog = join(directory, 'const/record/example/index.ts');
		const out = join(directory, 'seed.json');
		mkdirSync(dirname(catalog), { recursive: true });
		const unrelated = join(directory, 'const/record/unrelated/index.ts');
		mkdirSync(dirname(unrelated), { recursive: true });
		writeFileSync(
			unrelated,
			'throw new Error("Unrelated records must not be imported"); export const OTHER = {};'
		);
		writeFileSync(
			catalog,
			'export const MESSAGE = { id: "test/component/atom/example", role: { save: "action" }, text: { en: {save: "Save"}, ru: {save: "Сохранить"} } };'
		);
		const args = ['--root', directory, '--out', out, '--include-private'];
		const created = run(...args);
		assert.equal(created.status, 0, created.stderr);
		const seed = JSON.parse(readFileSync(out, 'utf8'));
		assert.equal(seed.format, 'stylist-translation-seed');
		assert.deepEqual(
			seed.tables.node.map((row) => row.id),
			['test/component/atom/example', 'test/component/atom/example#save']
		);
		assert.equal(seed.tables.translation[0].value, 'Сохранить');
		const database = join(directory, 'translation.sqlite');
		const restored = join(directory, 'restored.json');
		const build = spawnSync(
			process.execPath,
			['scripts/locale-db.mjs', 'build', '--seed', out, '--db', database],
			{ encoding: 'utf8' }
		);
		assert.equal(build.status, 0, build.stderr);
		const dump = spawnSync(
			process.execPath,
			['scripts/locale-db.mjs', 'dump', '--db', database, '--out', restored],
			{ encoding: 'utf8' }
		);
		assert.equal(dump.status, 0, dump.stderr);
		assert.deepEqual(JSON.parse(readFileSync(restored, 'utf8')), seed);
		assert.equal(run(...args, '--check').status, 0);
		const before = readFileSync(out);
		writeFileSync(catalog, readFileSync(catalog, 'utf8').replace('Save', 'Save changes'));
		assert.notEqual(run(...args, '--check').status, 0);
		assert.deepEqual(readFileSync(out), before);
	} finally {
		assert.equal(dirname(resolve(directory)), resolve(tmpdir()));
		rmSync(directory, { recursive: true, force: true });
	}
});
