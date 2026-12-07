// Seed phase: brings the translation seed up to date with the message catalogs of the code.
// The rules are in locale-seed-sync.mjs.
//
//   yarn locale:seed            update the seed file
//   yarn locale:seed --check    exit 1 when the seed is out of date (CI)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { readCatalogNodes } from './locale-catalog.mjs';
import { SEED_PATH, parse, serialize } from './locale-seed-format.mjs';
import { syncSeed } from './locale-seed-sync.mjs';

const check = process.argv.includes('--check');
// Compared without line endings: a Windows checkout turns the file to CRLF.
const previous = existsSync(SEED_PATH)
	? readFileSync(SEED_PATH, 'utf8').replace(/\r\n/g, '\n')
	: undefined;
const seed = previous ? parse(previous) : { locale: [], node: [], translation: [] };
const { tables, stats } = syncSeed(seed, await readCatalogNodes());
const text = serialize(tables);
const counts = `${tables.node.length} nodes, ${tables.translation.length} translations, ${tables.locale.length} locales`;

if (check) {
	if (text !== previous) {
		console.error(`${SEED_PATH} is out of date: run yarn locale:seed (${JSON.stringify(stats)})`);
		process.exitCode = 1;
	} else console.log(`${SEED_PATH} is up to date: ${counts}`);
} else {
	mkdirSync(dirname(SEED_PATH), { recursive: true });
	if (text !== previous) writeFileSync(SEED_PATH, text);
	console.log(`${SEED_PATH}: ${counts}; ${JSON.stringify(stats)}`);
}
