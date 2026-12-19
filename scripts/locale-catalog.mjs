// Message catalogs of the code: `<domain>/const/record/<family>/index.ts` of the
// workspace as component and text nodes of the central translation catalog.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { boundary } from './check-public-boundary.mjs';
import ts from 'typescript';

/** Inspect object shape before importing: unrelated records may have runtime dependencies. */
export function isMessageCatalogSource(source) {
	const file = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
	return file.statements.some((statement) => {
		if (
			!ts.isVariableStatement(statement) ||
			!statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
		)
			return false;
		return statement.declarationList.declarations.some((declaration) => {
			let value = declaration.initializer;
			while (
				value &&
				(ts.isAsExpression(value) ||
					ts.isSatisfiesExpression(value) ||
					ts.isParenthesizedExpression(value))
			)
				value = value.expression;
			if (!value || !ts.isObjectLiteralExpression(value)) return false;
			const keys = new Set(
				value.properties.map((property) =>
					property.name && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
						? property.name.text
						: undefined
				)
			);
			return ['id', 'role', 'text'].every((key) => keys.has(key));
		});
	});
}

const placeholders = (value) =>
	[
		...new Set(
			(typeof value === 'string' ? [value] : Object.values(value)).flatMap((form) =>
				[...String(form).matchAll(/\{(\w+)\}/g)].map((match) => match[1])
			)
		)
	].sort();

/** Stored form of a message: plain text, or plural forms as a JSON object. */
export const store = (value) => (typeof value === 'string' ? value : JSON.stringify(value));

export const hash = (stored) => createHash('sha256').update(stored).digest('hex').slice(0, 16);

/**
 * Catalog nodes of the code. Only public modules by default: the seed is committed to the public
 * design-system repository and shipped in the npm package, so private texts stay out of it. Components: `{ id, kind: 'component', file }`; texts:
 * `{ id, kind: 'text', parent_id, role, plural, placeholders, source, source_hash, file,
 * translations: { <locale>: stored value } }`.
 */
export async function readCatalogNodes(root = 'modules', { includePrivate = false } = {}) {
	const hidden = includePrivate ? new Set() : new Set(boundary('.').privatePaths);
	const paths = [];
	const walk = (dir) => {
		for (const name of readdirSync(dir)) {
			if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue;
			const path = join(dir, name);
			if (hidden.has(path)) continue;
			if (statSync(path).isDirectory()) walk(path);
			else if (
				/[\\/]const[\\/]record[\\/][^\\/]+[\\/]index\.ts$/.test(path) &&
				isMessageCatalogSource(readFileSync(path, 'utf8'))
			)
				paths.push(path);
		}
	};
	walk(resolve(root));
	paths.sort();

	const nodes = [];
	const owners = new Map();
	for (const path of paths) {
		const catalog = Object.values(await import(pathToFileURL(path).href))[0];
		const file = relative(resolve('.'), path).split(sep).join('/');
		if (!catalog?.id || !catalog.text?.en || !catalog.role) {
			throw new Error(`${file}: not a MessageCatalog with id, role and text`);
		}
		if (owners.has(catalog.id)) {
			throw new Error(`${file}: id ${catalog.id} is already used by ${owners.get(catalog.id)}`);
		}
		owners.set(catalog.id, file);
		nodes.push({ id: catalog.id, kind: 'component', plural: 0, file });
		for (const [key, value] of Object.entries(catalog.text.en)) {
			const source = store(value);
			const translations = {};
			for (const [locale, texts] of Object.entries(catalog.text)) {
				if (locale !== 'en' && texts[key] !== undefined) translations[locale] = store(texts[key]);
			}
			nodes.push({
				id: `${catalog.id}#${key}`,
				kind: 'text',
				parent_id: catalog.id,
				role: catalog.role[key],
				plural: typeof value === 'string' ? 0 : 1,
				placeholders: JSON.stringify(placeholders(value)),
				source,
				source_hash: hash(source),
				file,
				translations
			});
		}
	}
	return nodes;
}
