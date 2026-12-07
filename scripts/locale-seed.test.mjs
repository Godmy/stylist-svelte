import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { hash } from './locale-catalog.mjs';
import { normalize, parse, readTables, serialize, writeTables } from './locale-seed-format.mjs';
import { syncSeed } from './locale-seed-sync.mjs';

const text = (id, source, translations = {}) => ({
	id,
	kind: 'text',
	parent_id: id.split('#')[0],
	role: 'action',
	plural: 0,
	placeholders: '[]',
	source,
	source_hash: hash(source),
	file: 'catalog.ts',
	translations
});
const component = (id) => ({ id, kind: 'component', plural: 0, file: 'catalog.ts' });
const empty = { locale: [], node: [], translation: [] };
const row = (tables, nodeId, locale) =>
	tables.translation.find((item) => item.node_id === nodeId && item.locale === locale);

test('a new text enters with the catalog translations and its languages', () => {
	const { tables, stats } = syncSeed(
		empty,
		[component('a/component/atom/x'), text('a/component/atom/x#ok', 'OK', { ru: 'Да' })],
		't0'
	);
	assert.deepEqual(stats, { added: 2, changed: 0, review: 0, removed: 0, translations: 1 });
	assert.deepEqual(row(tables, 'a/component/atom/x#ok', 'ru'), {
		node_id: 'a/component/atom/x#ok',
		locale: 'ru',
		value: 'Да',
		status: 'translated',
		updated_by: 'code',
		updated_at: 't0'
	});
	assert.deepEqual(
		tables.locale.map(({ code, fallback, revision }) => [code, fallback, revision]),
		[
			['en', null, 0],
			['ru', 'en', 1]
		]
	);
});

test('a changed source marks translations for review; a translator edit survives the code', () => {
	const first = syncSeed(
		empty,
		[text('x#a', 'Save', { ru: 'Сохранить', ka: 'შენახვა' })],
		't0'
	).tables;
	Object.assign(row(first, 'x#a', 'ka'), { value: 'შეინახე', updated_by: 'translator' });
	const { tables, stats } = syncSeed(
		first,
		[text('x#a', 'Save all', { ru: 'Сохранить', ka: 'შენახვა' })],
		't1'
	);
	assert.equal(stats.review, 2);
	assert.equal(row(tables, 'x#a', 'ru').status, 'needs-review');
	assert.equal(row(tables, 'x#a', 'ka').value, 'შეინახე');
	assert.equal(row(tables, 'x#a', 'ka').status, 'needs-review');
	const edited = syncSeed(tables, [text('x#a', 'Save all', { ru: 'Сохранить всё' })], 't2').tables;
	assert.deepEqual(
		[row(edited, 'x#a', 'ru').value, row(edited, 'x#a', 'ru').status],
		['Сохранить всё', 'translated']
	);
});

test('a text that left the code keeps its row and comes back', () => {
	const first = syncSeed(empty, [text('x#a', 'A'), text('x#b', 'B')], 't0').tables;
	const gone = syncSeed(first, [text('x#a', 'A')], 't1').tables;
	assert.equal(gone.node.find((node) => node.id === 'x#b').removed_at, 't1');
	const back = syncSeed(gone, [text('x#a', 'A'), text('x#b', 'B')], 't2').tables;
	assert.equal(back.node.find((node) => node.id === 'x#b').removed_at, null);
});

test('seed → SQLite → seed gives the same file', () => {
	const tables = syncSeed(
		empty,
		[
			component('x'),
			text('x#a', 'A', { ru: 'А', ar: 'أ' }),
			{ ...text('x#n', '{"one":"{count} file","other":"{count} files"}'), plural: 1 }
		],
		't0'
	).tables;
	const seed = serialize(tables);
	const database = new DatabaseSync(':memory:');
	writeTables(database, tables);
	const dumped = readTables(database);
	assert.equal(serialize(dumped), seed);
	assert.deepEqual(parse(seed), normalize(tables));
	assert.throws(() =>
		database
			.prepare(
				`INSERT INTO "node" VALUES ('y', 'text', NULL, 'nope', 0, NULL, NULL, NULL, NULL, NULL)`
			)
			.run()
	);
});
