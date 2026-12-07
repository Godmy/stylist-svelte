import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { excludedPackageDomains, moduleSources } from './prepare-module-sources.mjs';

async function resolveSource(target) {
	const candidates = [target];
	if (target.endsWith('.svelte')) candidates.push(target + '.ts');
	if (target.endsWith('.js')) candidates.push(target.slice(0, -3) + '.ts');
	if (!extname(target)) candidates.push(target + '.ts', target + '.svelte', target + '.json');
	candidates.push(join(target, 'index.ts'), join(target, 'index.svelte'));
	for (const candidate of candidates) {
		try {
			if ((await stat(candidate)).isFile()) return candidate;
		} catch {
			// Try the next source extension.
		}
	}
	throw new Error(`Package dependency is missing: ${target}`);
}

export function localImports(filename, content, { includeGlobs = false } = {}) {
	const scripts = filename.endsWith('.svelte')
		? [...content.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1])
		: [content];
	const imports = [];
	for (const script of scripts) {
		const source = ts.createSourceFile(filename + '.ts', script, ts.ScriptTarget.Latest, true);
		function visit(node) {
			if (
				(ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
				node.moduleSpecifier &&
				ts.isStringLiteral(node.moduleSpecifier)
			) {
				imports.push(node.moduleSpecifier.text);
			} else if (
				ts.isCallExpression(node) &&
				node.expression.kind === ts.SyntaxKind.ImportKeyword &&
				node.arguments.length === 1 &&
				ts.isStringLiteral(node.arguments[0])
			) {
				imports.push(node.arguments[0].text);
			}
			if (
				includeGlobs &&
				ts.isCallExpression(node) &&
				node.expression.getText(source) === 'import.meta.glob'
			) {
				const addPattern = (value) => {
					if (!value) return;
					if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value))
						imports.push(value.text);
					else if (ts.isArrayLiteralExpression(value)) value.elements.forEach(addPattern);
				};
				addPattern(node.arguments[0]);
			}
			ts.forEachChild(node, visit);
		}
		visit(source);
	}
	return imports;
}

export async function checkPackageSource(packageRoot) {
	const lib = resolve(packageRoot, 'src/lib');
	// Every module, regardless of STYLIST_MODULES: private imports must be recognised.
	const domains = moduleSources(packageRoot, { modules: 'all', exclude: '' });
	const excluded = excludedPackageDomains(packageRoot);
	const roots = [[lib, ''], ...Object.entries(domains).map(([name, path]) => [path, name])];
	const logicalPath = (filename) => {
		for (const [root, domain] of roots) {
			const rest = relative(root, filename).replaceAll('\\', '/');
			if (!rest.startsWith('../') && rest !== '..') return [domain, rest].filter(Boolean).join('/');
		}
		return relative(lib, filename).replaceAll('\\', '/');
	};
	const logicalSource = (subpath) => {
		const [domain, ...parts] = subpath.split('/');
		return domains[domain] ? join(domains[domain], ...parts) : join(lib, subpath);
	};
	try {
		// Only the public root is committed; index.full.ts is local-only (clean clones lack it).
		await stat(join(lib, 'index.ts'));
	} catch {
		throw new Error(
			'Generated public entrypoint src/lib/index.ts is missing. Dmitrii must run yarn stylist:index from the site root before packaging.'
		);
	}
	const pending = [join(lib, 'index.ts')];
	const visited = new Set();
	while (pending.length) {
		const filename = await resolveSource(pending.pop());
		if (visited.has(filename)) continue;
		visited.add(filename);
		const path = logicalPath(filename);
		if (
			path.startsWith('../') ||
			excluded.has(path.split('/')[0]) ||
			/(^|\/)index\.full\./.test(path) ||
			/\.(story|test|spec)\./.test(path) ||
			/(^|\/)story-[^/]+\.svelte/.test(path)
		) {
			throw new Error(`Public package depends on an excluded source: ${path}`);
		}
		if (!filename.endsWith('.ts') && !filename.endsWith('.svelte')) continue;
		const content = await readFile(filename, 'utf8');
		for (const specifier of localImports(filename, content)) {
			const clean = specifier.split('?')[0];
			if (/^stylist-svelte-(?:travel|booking|admin|sakartvelo|stuff)(?:\/|$)/.test(clean)) {
				throw new Error(
					`Public package depends on private package ${clean.split('/')[0]}: ${path}`
				);
			}
			if (clean === '$stylist') pending.push(join(lib, 'index.ts'));
			else if (clean.startsWith('$stylist/')) pending.push(logicalSource(clean.slice(9)));
			else if (clean.startsWith('stylist-svelte/')) pending.push(logicalSource(clean.slice(15)));
			else if (clean.startsWith('.')) {
				if (
					filename === join(lib, 'index.ts') &&
					clean.startsWith('./') &&
					domains[clean.slice(2).split('/')[0]]
				) {
					throw new Error(
						'Generated umbrella entrypoint still references removed domain folders. Dmitrii must run yarn stylist:manifest from the site root.'
					);
				}
				pending.push(resolve(dirname(filename), clean));
			}
		}
	}
	return visited.size;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
	checkPackageSource(root)
		.then((count) => console.log(`Public package source: ${count} dependencies checked.`))
		.catch((error) => {
			console.error(error.message);
			process.exitCode = 1;
		});
}
