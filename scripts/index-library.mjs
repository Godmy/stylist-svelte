// Full index generation before a build: every domain that no other session leases, the root
// barrels and the sandbox manifests. The generator is the private tools module, so a public
// checkout and CI build from the committed barrels.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS = 'modules/sandbox/tools';

/** Returns whether the generator ran; throws when it failed. */
export function indexLibrary(root, { env = process.env, run = spawnSync } = {}) {
	if (env.CI || !existsSync(join(root, TOOLS, 'node_modules/typescript'))) {
		console.log('Index generation skipped: building from the existing barrels.');
		return false;
	}
	const { status, error } = run(
		process.execPath,
		['--disable-warning=ExperimentalWarning', join(TOOLS, 'scripts/manifest.mjs')],
		{ cwd: root, stdio: 'inherit' }
	);
	if (error) throw error;
	if (status) throw new Error(`Index generation failed with exit code ${status}`);
	return true;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
	indexLibrary(fileURLToPath(new URL('../', import.meta.url)));
