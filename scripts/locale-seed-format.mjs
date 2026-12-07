// Translation seed format: the portable description of the reference translation tables.
//
// The seed is one JSON file: `schema` describes the tables in portable terms (text or integer
// columns, primary keys, references, allowed values) and `tables` holds their rows exactly as
// they are stored. Any product creates the same tables from `schema` and inserts the rows.
// Today the seed is the source of truth; the reference SQLite database is built from it. When the
// database becomes the reference, it writes the seed for other products (`locale:dump`).
import { TOKEN_TEXT_ROLE } from '../modules/design-system/localization/const/array/text-role/index.ts';
import { TOKEN_TRANSLATION } from '../modules/design-system/localization/const/array/translation/index.ts';

export const SEED_PATH = 'modules/design-system/localization/data/json/translation-seed/index.json';
export const SEED_FORMAT = 'stylist-translation-seed';
export const SEED_VERSION = 1;
/** Default location of the reference database: the ignored `.stylist` folder of the workspace. */
export const DB_PATH = '../.stylist/translation/reference.sqlite';

export const SCHEMA = {
	locale: {
		doc: 'Languages of the catalog.',
		primaryKey: ['code'],
		columns: [
			{ name: 'code', type: 'text', nullable: false, doc: 'BCP 47 tag: en, ru, pt-BR' },
			{ name: 'name', type: 'text', nullable: false, doc: 'English name' },
			{ name: 'native_name', type: 'text', nullable: false, doc: 'Name in the language itself' },
			{ name: 'dir', type: 'text', nullable: false, values: ['ltr', 'rtl'] },
			{
				name: 'fallback',
				type: 'text',
				nullable: true,
				references: 'locale.code',
				doc: 'Next language for missing texts: pt-BR → pt → en; null for en'
			},
			{ name: 'enabled', type: 'integer', nullable: false, values: [0, 1] },
			{
				name: 'revision',
				type: 'integer',
				nullable: false,
				doc: 'Grows with every change of the language; caches of its pack use it'
			}
		]
	},
	node: {
		doc: 'Central catalog of IDs: components and their texts.',
		primaryKey: ['id'],
		columns: [
			{
				name: 'id',
				type: 'text',
				nullable: false,
				doc: 'Component: <domain>/<cluster>/<joint>/<family>; text: <component id>#<key>'
			},
			{ name: 'kind', type: 'text', nullable: false, values: ['component', 'text'] },
			{
				name: 'parent_id',
				type: 'text',
				nullable: true,
				references: 'node.id',
				doc: 'Component of a text; null for a component'
			},
			{
				name: 'role',
				type: 'text',
				nullable: true,
				values: [...TOKEN_TEXT_ROLE],
				doc: 'Kind of a text'
			},
			{
				name: 'plural',
				type: 'integer',
				nullable: false,
				values: [0, 1],
				doc: 'Text has CLDR plural forms'
			},
			{
				name: 'placeholders',
				type: 'text',
				nullable: true,
				doc: 'JSON array of {name} placeholders of the source'
			},
			{
				name: 'source',
				type: 'text',
				nullable: true,
				doc: 'English text; plural forms as a JSON object {"one": …, "other": …}'
			},
			{ name: 'source_hash', type: 'text', nullable: true, doc: 'Changes when the source changes' },
			{ name: 'file', type: 'text', nullable: true, doc: 'Catalog file in stylist-svelte' },
			{ name: 'removed_at', type: 'text', nullable: true, doc: 'ISO time the text left the code' }
		]
	},
	translation: {
		doc: 'Texts in every language but English (English is node.source).',
		primaryKey: ['node_id', 'locale'],
		columns: [
			{ name: 'node_id', type: 'text', nullable: false, references: 'node.id' },
			{ name: 'locale', type: 'text', nullable: false, references: 'locale.code' },
			{
				name: 'value',
				type: 'text',
				nullable: false,
				doc: 'Text; plural forms as a JSON object, as in node.source'
			},
			{ name: 'status', type: 'text', nullable: false, values: [...TOKEN_TRANSLATION] },
			{
				name: 'updated_by',
				type: 'text',
				nullable: false,
				doc: '"code" when taken from a catalog in stylist-svelte; otherwise the translator'
			},
			{ name: 'updated_at', type: 'text', nullable: false, doc: 'ISO time' }
		]
	}
};

/** Tables in insertion order (references point backwards). */
export const TABLES = ['locale', 'node', 'translation'];

const keyOf = (table, row) => SCHEMA[table].primaryKey.map((name) => row[name]).join('\u0000');

/** Rows ordered by primary key, columns in schema order: the seed is stable under re-runs. */
export function normalize(tables) {
	const result = {};
	for (const table of TABLES) {
		const columns = SCHEMA[table].columns.map((column) => column.name);
		result[table] = (tables[table] ?? [])
			.map((row) => Object.fromEntries(columns.map((name) => [name, row[name] ?? null])))
			.sort((a, b) => (keyOf(table, a) < keyOf(table, b) ? -1 : 1));
	}
	return result;
}

/** Seed text: schema pretty-printed, one row per line so diffs show changed texts. */
export function serialize(tables) {
	const normalized = normalize(tables);
	const lines = [
		'{',
		`\t"format": ${JSON.stringify(SEED_FORMAT)},`,
		`\t"version": ${SEED_VERSION},`,
		`\t"schema": ${JSON.stringify(SCHEMA, null, '\t').replace(/\n/g, '\n\t')},`,
		'\t"tables": {'
	];
	TABLES.forEach((table, index) => {
		const rows = normalized[table].map((row) => `\t\t\t${JSON.stringify(row)}`).join(',\n');
		lines.push(
			`\t\t${JSON.stringify(table)}: [${rows ? `\n${rows}\n\t\t` : ''}]${index < TABLES.length - 1 ? ',' : ''}`
		);
	});
	lines.push('\t}', '}', '');
	return lines.join('\n');
}

export function parse(text) {
	const seed = JSON.parse(text);
	if (seed.format !== SEED_FORMAT || seed.version !== SEED_VERSION) {
		throw new Error(`not a ${SEED_FORMAT} v${SEED_VERSION} file`);
	}
	return normalize(seed.tables);
}

const quote = (name) => `"${name}"`;
const literal = (value) =>
	typeof value === 'number' ? String(value) : `'${String(value).replace(/'/g, "''")}'`;

/** SQL DDL of the schema; SQLite syntax that most SQL databases also accept. */
export function ddl() {
	return TABLES.map((table) => {
		const { columns, primaryKey } = SCHEMA[table];
		const lines = columns.map(
			(column) =>
				`\t${quote(column.name)} ${column.type === 'integer' ? 'INTEGER' : 'TEXT'}${column.nullable ? '' : ' NOT NULL'}` +
				(column.values
					? ` CHECK (${quote(column.name)} IN (${column.values.map(literal).join(', ')}))`
					: '')
		);
		lines.push(`\tPRIMARY KEY (${primaryKey.map(quote).join(', ')})`);
		for (const column of columns.filter((column) => column.references)) {
			const [target, targetColumn] = column.references.split('.');
			lines.push(
				`\tFOREIGN KEY (${quote(column.name)}) REFERENCES ${quote(target)} (${quote(targetColumn)})`
			);
		}
		return `CREATE TABLE ${quote(table)} (\n${lines.join(',\n')}\n);`;
	}).join('\n\n');
}

/** Creates the tables in an empty database and inserts the seed rows (node:sqlite DatabaseSync). */
export function writeTables(database, tables) {
	const rows = normalize(tables);
	database.exec('PRAGMA foreign_keys = ON;');
	database.exec(ddl());
	database.exec('BEGIN; PRAGMA defer_foreign_keys = ON;');
	try {
		for (const table of TABLES) {
			const columns = SCHEMA[table].columns.map((column) => column.name);
			const insert = database.prepare(
				`INSERT INTO ${quote(table)} (${columns.map(quote).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`
			);
			for (const row of rows[table]) insert.run(...columns.map((name) => row[name]));
		}
		database.exec('COMMIT;');
	} catch (error) {
		database.exec('ROLLBACK;');
		throw error;
	}
}

/** Seed tables read back from a database. */
export function readTables(database) {
	return normalize(
		Object.fromEntries(
			TABLES.map((table) => [
				table,
				database
					.prepare(`SELECT * FROM ${quote(table)}`)
					.all()
					.map((row) => ({ ...row }))
			])
		)
	);
}
