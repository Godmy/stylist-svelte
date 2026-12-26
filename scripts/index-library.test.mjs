import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { indexLibrary } from './index-library.mjs';

test('runs the full generation only where the generator is installed, never in CI', (t) => {
	const root = mkdtempSync(join(tmpdir(), 'index-library-'));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const calls = [];
	const run = (_, args, options) => {
		calls.push([args.at(-1), options.cwd]);
		return { status: 0 };
	};
	assert.equal(indexLibrary(root, { env: {}, run }), false);
	mkdirSync(join(root, 'modules/sandbox/tools/node_modules/typescript'), { recursive: true });
	assert.equal(indexLibrary(root, { env: { CI: 'true' }, run }), false);
	assert.equal(indexLibrary(root, { env: {}, run }), true);
	assert.deepEqual(calls, [[join('modules/sandbox/tools/scripts/manifest.mjs'), root]]);
	assert.throws(() => indexLibrary(root, { env: {}, run: () => ({ status: 1 }) }), /exit code 1/);
});
