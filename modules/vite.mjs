import path from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { libraryRoot, workspaceAliases } from './workspace.mjs';
import {
	excludeFromGlobs,
	filterSandboxManifest,
	sandboxExclusion
} from '../scripts/public-sandbox.mjs';

/** Rebase the sandbox's root globs without changing its canonical /modules and /src/lib keys.
 * Vite keys a file outside its root as `/@fs/<absolute>`, relative to the importer or,
 * for wildcard globs under Vite 8, relative to the Vite root; every form maps back.
 */
export function rebaseWorkspaceGlobs(code, root = libraryRoot, importer, viteRoot) {
	const prefix = root.replaceAll('\\', '/').replace(/\/$/, '');
	const relativeTo = (from) => (path.relative(from, root).replaceAll('\\', '/') || '.') + '/';
	const relatives = [
		...new Set([
			...(importer ? [relativeTo(path.dirname(importer))] : []),
			...(viteRoot ? [relativeTo(viteRoot)] : [])
		])
	];
	const absolute = `key.replace(/^\\/@fs\\//, '').replace(${JSON.stringify(prefix)}, '')`;
	const canonical = relatives.length
		? `((key) => { for (const relative of ${JSON.stringify(relatives)}) if (key.startsWith(relative)) return '/' + key.slice(relative.length); return ${absolute}; })(key)`
		: absolute;
	return code.replace(
		/import\.meta\.glob(\s*<[^()]*?>)?\s*\(([\s\S]*?)\)/g,
		(call, generic = '', args) => {
			if (!/(['"`])!?\/(?:modules(?:\/|\.json)|src\/lib\/)/.test(args)) return call;
			const rewritten = args.replace(
				/(['"`])(!?)(\/(?:modules(?:\/|\.json)|src\/lib\/)[^'"`]*?)\1/g,
				(_, quote, negative, pattern) => quote + negative + '@stylist-workspace' + pattern + quote
			);
			return `Object.fromEntries(Object.entries(import.meta.glob${generic}(${rewritten})).map(([key, value]) => [${canonical}, value]))`;
		}
	);
}

/** Workspace sources keep their physical owners; the site owns the SvelteKit root.
 * `modules` ('all', 'public' or a comma list) is the consumer's default; STYLIST_MODULES wins.
 * @param {{ modules?: string }} [options]
 */
export function workspaceSandbox({ modules = 'public' } = {}) {
	const selection = {
		modules: process.env.STYLIST_MODULES || modules,
		exclude: process.env.STYLIST_EXCLUDE_MODULES || ''
	};
	const hidden = sandboxExclusion(libraryRoot, selection);
	const hiddenRoots = hidden.paths.map((item) =>
		path.resolve(libraryRoot, item).replaceAll('\\', '/').toLowerCase()
	);
	const negatives = [
		...hidden.paths.map((item) => '!/' + item + '/**'),
		...[...hidden.domains].map((domain) => '!/src/lib/' + domain + '/**')
	];
	let viteRoot;
	return {
		name: 'stylist-workspace-sources',
		enforce: 'pre',
		configResolved(config) {
			viteRoot = config.root;
		},
		config() {
			return {
				resolve: {
					alias: { ...workspaceAliases(), '@stylist-workspace': libraryRoot },
					dedupe: ['svelte']
				},
				server: { fs: { allow: [path.resolve(libraryRoot, '..')] } },
				assetsInclude: ['**/*.vert', '**/*.frag']
			};
		},
		load(id) {
			const file = id.split('?')[0].replaceAll('\\', '/');
			if (
				hiddenRoots.some(
					(root) => file.toLowerCase() === root || file.toLowerCase().startsWith(root + '/')
				)
			)
				throw new Error('Hidden workspace module: ' + file);
			if (file.endsWith('/index.full.json') && !existsSync(file))
				return readFileSync(file.replace('/index.full.json', '/index.json'), 'utf8');
			return null;
		},
		transform(code, id) {
			const file = id.split('?')[0];
			if (file.endsWith('.json')) {
				const parsed = JSON.parse(code);
				const data = file.replaceAll('\\', '/').endsWith('/modules.json')
					? Object.fromEntries(Object.entries(parsed).filter(([name]) => !hidden.modules.has(name)))
					: filterSandboxManifest(
							file.replace('/index.full.json', '/index.json'),
							parsed,
							hidden.domains
						);
				return { code: JSON.stringify(data), map: null };
			}
			const rewritten = rebaseWorkspaceGlobs(
				excludeFromGlobs(code, negatives),
				libraryRoot,
				file,
				viteRoot
			);
			return rewritten === code ? null : { code: rewritten, map: null };
		}
	};
}
