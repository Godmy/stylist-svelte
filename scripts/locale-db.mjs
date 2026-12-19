// Reference translation database (SQLite) and the seed it is made from or writes.
//
//   yarn locale:db   [--db <file>]                  seed → new reference database
//   yarn locale:dump [--db <file>] [--out <file>]   reference database → seed
//   yarn locale:sql                                 DDL of the tables, for another product
//
// Today the seed is the source of truth and `locale:db` rebuilds the database from it. When the
// database becomes the reference, `locale:dump` writes the seed that other products load.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
	DB_PATH,
	SEED_PATH,
	TABLES,
	ddl,
	parse,
	readTables,
	serialize,
	writeTables
} from './locale-seed-format.mjs';

const [command] = process.argv.slice(2);
const option = (name, fallback) => {
	const index = process.argv.indexOf(name);
	return index === -1 ? fallback : process.argv[index + 1];
};
const db = option('--db', DB_PATH);
const seedPath = option('--seed', SEED_PATH);

if (command === 'sql') {
	process.stdout.write(`${ddl()}\n`);
} else if (command === 'build') {
	const seed = parse(readFileSync(seedPath, 'utf8'));
	mkdirSync(dirname(db), { recursive: true });
	for (const file of [db, `${db}-journal`]) rmSync(file, { force: true });
	const database = new DatabaseSync(db);
	writeTables(database, seed);
	const counts = TABLES.map(
		(table) => `${table} ${database.prepare(`SELECT count(*) AS n FROM "${table}"`).get().n}`
	).join(', ');
	database.close();
	console.log(`${db}: ${counts}`);
} else if (command === 'dump') {
	if (!existsSync(db)) throw new Error(`${db} does not exist: run yarn locale:db`);
	const database = new DatabaseSync(db, { readOnly: true });
	const tables = readTables(database);
	database.close();
	const out = option('--out', seedPath);
	writeFileSync(out, serialize(tables));
	console.log(`${out}: ${TABLES.map((table) => `${table} ${tables[table].length}`).join(', ')}`);
} else {
	console.error('usage: locale-db.mjs build|dump|sql [--db <file>] [--seed <file>] [--out <file>]');
	process.exitCode = 1;
}
