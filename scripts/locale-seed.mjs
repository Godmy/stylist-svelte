// Seed phase: brings the translation seed up to date with the message catalogs of the code.
// The rules are in locale-seed-sync.mjs.
//
//   yarn locale:seed            update the seed file
//   yarn locale:seed --check    exit 1 when the seed is out of date (CI)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { readCatalogNodes } from './locale-catalog.mjs';
import { SEED_PATH, parse, serialize } from './locale-seed-format.mjs';
import { syncSeed } from './locale-seed-sync.mjs';

const check = process.argv.includes('--check');
const option = (name, fallback) => {
	const index = process.argv.indexOf(name);
	if (index < 0) return fallback;
	const value = process.argv[index + 1];
	if (!value || value.startsWith('--')) throw new Error(`Missing value: ${name}`);
	return value;
};
const root = option('--root', 'modules');
const seedPath = option('--out', SEED_PATH);
const includePrivate = process.argv.includes('--include-private');
// A scoped/private catalog must never replace the seed shipped with the public library.
if ((includePrivate || root !== 'modules') && resolve(seedPath) === resolve(SEED_PATH)) {
	throw new Error('Scoped/private catalogs require --out pointing to a separate seed file.');
}
// Compared without line endings: a Windows checkout turns the file to CRLF.
const previous = existsSync(seedPath)
	? readFileSync(seedPath, 'utf8').replace(/\r\n/g, '\n')
	: undefined;
const seed = previous ? parse(previous) : { locale: [], node: [], translation: [] };
const { tables, stats } = syncSeed(seed, await readCatalogNodes(root, { includePrivate }));
const text = serialize(tables);
const counts = `${tables.node.length} nodes, ${tables.translation.length} translations, ${tables.locale.length} locales`;

if (check) {
	if (text !== previous) {
		console.error(
			`${seedPath} is out of date: run yarn locale:seed with the same scope (${JSON.stringify(stats)})`
		);
		process.exitCode = 1;
	} else console.log(`${seedPath} is up to date: ${counts}`);
} else {
	mkdirSync(dirname(seedPath), { recursive: true });
	if (text !== previous) writeFileSync(seedPath, text);
	console.log(`${seedPath}: ${counts}; ${JSON.stringify(stats)}`);
}
