import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { rebaseWorkspaceGlobs, workspaceSandbox } from './vite.mjs';
import { libraryRoot, workspaceSources, workspaceRegistry } from './workspace.mjs';

test('every registered domain export resolves to its actual owner', () => {
	const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
	for (const [domain, owner] of Object.entries(workspaceSources())) {
		const target = pkg.exports['./' + domain + '/*'];
		assert.ok(target, domain);
		assert.equal(path.resolve(libraryRoot, 'modules', target.replace(/\/\*$/, '')), owner);
	}
});

test('Vite tracks the domain registry and resolves the interaction toolbar', async () => {
	const { loadConfigFromFile } = await import('vite');
	const site = path.resolve(libraryRoot, '../stylist-svelte.online');
	const config = await loadConfigFromFile(
		{ command: 'serve', mode: 'development' },
		path.join(site, 'vite.config.ts'),
		site
	);
	assert.ok(
		config?.dependencies.some(
			(file) => path.resolve(file) === path.join(libraryRoot, 'modules.json')
		)
	);
	const aliases = workspaceSandbox({ modules: 'all' }).config().resolve.alias;
	for (const domain of ['toolbar', 'settings']) {
		assert.equal(
			aliases['$stylist/' + domain],
			path.join(libraryRoot, 'modules/interaction', domain)
		);
	}
});

test('globs keep canonical keys when the site has a different root', () => {
	const code = rebaseWorkspaceGlobs(
		"import.meta.glob(['/modules/*/component/*.ts', '!/modules/private/**'])",
		'/workspace/library'
	);
	let patterns;
	const result = Function(
		'glob',
		'return ' + code.replace('import.meta.glob', 'glob')
	)((input) => {
		patterns = input;
		return { '/@fs//workspace/library/modules/core/component/button.ts': 'module' };
	});
	assert.deepEqual(patterns, [
		'@stylist-workspace/modules/*/component/*.ts',
		'!@stylist-workspace/modules/private/**'
	]);
	assert.deepEqual(result, { '/modules/core/component/button.ts': 'module' });
});

test('globs map importer- and root-relative keys back to canonical keys', () => {
	const code = rebaseWorkspaceGlobs(
		"import.meta.glob('/modules/*/component/*.ts')",
		'/workspace/library',
		'/workspace/library/modules/sandbox/explorer/state.ts',
		'/workspace/site'
	);
	const result = Function(
		'glob',
		'return ' + code.replace('import.meta.glob', 'glob')
	)(() => ({
		'../../../modules/core/component/a.ts': 'importer',
		'../library/modules/core/component/b.ts': 'root',
		'/@fs//workspace/library/modules/core/component/c.ts': 'absolute'
	}));
	assert.deepEqual(result, {
		'/modules/core/component/a.ts': 'importer',
		'/modules/core/component/b.ts': 'root',
		'/modules/core/component/c.ts': 'absolute'
	});
});

test('relative globs retain their importer context', () => {
	const original = "import.meta.glob('../../../data/icon/*.svg', { eager: true, query: '?raw' })";
	assert.equal(rebaseWorkspaceGlobs(original), original);
});

test('public compilation excludes private sources and filters the registry', () => {
	const previous = process.env.STYLIST_MODULES;
	process.env.STYLIST_MODULES = 'public';
	try {
		const plugin = workspaceSandbox();
		const privateModule = Object.values(workspaceRegistry).find(
			(module) => module.private && module.domains.length
		);
		assert.throws(
			() => plugin.load(path.resolve(libraryRoot, privateModule.path, 'index.ts')),
			/Hidden workspace module/
		);
		const rewritten = plugin.transform(
			"const stories = import.meta.glob('/modules/*/*/component/**/index.story.ts')",
			'/site/src/page.ts'
		).code;
		assert.ok(rewritten.includes('!@stylist-workspace/'));
		const result = JSON.parse(
			plugin.transform(JSON.stringify(workspaceRegistry), libraryRoot + '/modules.json').code
		);
		assert.ok(Object.values(result).every((module) => !module.private));
	} finally {
		if (previous === undefined) delete process.env.STYLIST_MODULES;
		else process.env.STYLIST_MODULES = previous;
	}
});

test('the consumer default selects modules unless STYLIST_MODULES overrides it', () => {
	const previous = process.env.STYLIST_MODULES;
	const privateFile = () => {
		const privateModule = Object.values(workspaceRegistry).find(
			(module) => module.private && module.domains.length
		);
		return path.resolve(libraryRoot, privateModule.path, 'index.ts');
	};
	try {
		delete process.env.STYLIST_MODULES;
		assert.equal(workspaceSandbox({ modules: 'all' }).load(privateFile()), null);
		assert.throws(() => workspaceSandbox().load(privateFile()), /Hidden workspace module/);
		process.env.STYLIST_MODULES = 'public';
		assert.throws(
			() => workspaceSandbox({ modules: 'all' }).load(privateFile()),
			/Hidden workspace module/
		);
	} finally {
		if (previous === undefined) delete process.env.STYLIST_MODULES;
		else process.env.STYLIST_MODULES = previous;
	}
});

test('Vite resolves stories and the sidebar registry across the workspace boundary', async () => {
	const { createServer } = await import('vite');
	const { mkdir, mkdtemp, writeFile, rm } = await import('node:fs/promises');
	const site = path.resolve(libraryRoot, '../stylist-svelte.online');
	const temporary = path.join(site, '.tmp');
	await mkdir(temporary, { recursive: true });
	const fixture = await mkdtemp(path.join(temporary, 'workspace-glob-'));
	let server;
	try {
		await writeFile(
			path.join(fixture, 'probe.ts'),
			"export const stories = import.meta.glob('/modules/design-system/html/component/atom/button/index.story.ts');\n" +
				"export const registries = import.meta.glob('/modules.json', { eager: true, import: 'default' });\n" +
				"export { resolveModuleGroup } from '$stylist/domain/function/resolve/module-group';"
		);
		// A wildcard glob from a nested importer, like the sandbox explorer's story registry.
		await mkdir(path.join(fixture, 'nested', 'deeper'), { recursive: true });
		await writeFile(
			path.join(fixture, 'nested', 'deeper', 'wildcard.ts'),
			"export const stories = import.meta.glob('/modules/*/html/component/atom/*/index.story.ts');"
		);
		server = await createServer({
			configFile: false,
			root: fixture,
			plugins: [workspaceSandbox()],
			server: { middlewareMode: true },
			logLevel: 'error'
		});
		const output = await server.transformRequest('/probe.ts');
		assert.ok(output?.code.includes('html/component/atom/button/index.story.ts'), output?.code);
		assert.ok(!output?.code.includes('Object.assign({})'), output?.code);
		const { registries, resolveModuleGroup } = await server.ssrLoadModule('/probe.ts');
		assert.ok(
			registries['/modules.json']?.['design-system']?.domains.includes('html'),
			JSON.stringify(Object.keys(registries))
		);
		const groups = resolveModuleGroup(registries['/modules.json'], ['html', 'button', 'chart']);
		assert.deepEqual(groups, [
			{ name: 'design-system', domains: ['html'] },
			{ name: 'interaction', domains: ['button'] },
			{ name: 'information', domains: ['chart'] }
		]);
		const { stories } = await server.ssrLoadModule('/nested/deeper/wildcard.ts');
		assert.ok(
			Object.keys(stories).includes(
				'/modules/design-system/html/component/atom/button/index.story.ts'
			),
			JSON.stringify(Object.keys(stories).slice(0, 3))
		);
	} finally {
		await server?.close();
		await rm(fixture, { recursive: true, force: true });
	}
});

test('site consumes the source workspace and the library has no site toolchain', () => {
	const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
	const workspaceRoot = path.resolve(libraryRoot, '..');
	const workspace = read(path.join(workspaceRoot, 'package.json'));
	const site = read(path.join(workspaceRoot, 'stylist-svelte.online/package.json'));
	const library = read(path.join(libraryRoot, 'package.json'));
	for (const location of ['stylist-svelte', 'stylist-svelte/modules', 'stylist-svelte.online'])
		assert.ok(workspace.workspaces.includes(location));
	assert.equal(site.dependencies['@stylist/source'], 'workspace:*');
	assert.equal(site.dependencies['stylist-svelte'], undefined);
	for (const dependency of ['@sveltejs/kit', '@sveltejs/adapter-cloudflare', 'wrangler'])
		assert.equal(library.devDependencies[dependency], undefined);
	assert.throws(() => readFileSync(path.join(libraryRoot, 'yarn.lock')), /ENOENT/);
	assert.throws(
		() => readFileSync(path.join(workspaceRoot, 'stylist-svelte.online/yarn.lock')),
		/ENOENT/
	);
	assert.ok(
		readFileSync(path.join(libraryRoot, 'standalone/yarn.lock'), 'utf8').includes(
			'stylist-svelte@workspace:.'
		)
	);
});
