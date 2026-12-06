// Rules of the seed phase: the code owns the IDs and the English source, the seed owns the
// translations.
// - a new text enters with the translations of its catalog (status translated, updated_by code);
// - a changed English source marks its translations needs-review;
// - a catalog translation replaces a seed one only while nobody else edited it (updated_by code);
// - a text that left the code keeps its row and gets removed_at; it is cleared when it returns;
// - every language whose translations changed gets revision + 1.
import { LOCALIZATION_LOCALE_RTL } from '../modules/design-system/localization/const/array/locale-rtl/index.ts';

const display = (code, locale) => {
	try {
		return new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code;
	} catch {
		return code;
	}
};

/** New seed tables from the previous ones and the catalog nodes of the code (readCatalogNodes). */
export function syncSeed(seed, code, now = new Date().toISOString()) {
	const clone = (rows) => rows.map((row) => ({ ...row }));
	const nodes = new Map(clone(seed.node).map((row) => [row.id, row]));
	const translations = new Map(
		clone(seed.translation).map((row) => [`${row.node_id}\u0000${row.locale}`, row])
	);
	const locales = new Map(clone(seed.locale).map((row) => [row.code, row]));
	const touched = new Set();
	const stats = { added: 0, changed: 0, review: 0, removed: 0, translations: 0 };
	const present = new Set(code.map((node) => node.id));

	for (const { translations: texts, ...node } of code) {
		const row = nodes.get(node.id);
		if (!row) {
			nodes.set(node.id, { ...node, removed_at: null });
			stats.added++;
		} else {
			if (row.source_hash !== node.source_hash) {
				for (const translation of translations.values()) {
					if (translation.node_id === node.id && translation.status === 'translated') {
						translation.status = 'needs-review';
						translation.updated_at = now;
						touched.add(translation.locale);
						stats.review++;
					}
				}
			}
			const next = { ...row, ...node, removed_at: null };
			if (JSON.stringify(next) !== JSON.stringify(row)) stats.changed++;
			nodes.set(node.id, next);
		}
		for (const [locale, value] of Object.entries(texts ?? {})) {
			const key = `${node.id}\u0000${locale}`;
			const translation = translations.get(key);
			if (!translation) {
				translations.set(key, {
					node_id: node.id,
					locale,
					value,
					status: 'translated',
					updated_by: 'code',
					updated_at: now
				});
			} else if (translation.updated_by === 'code' && translation.value !== value) {
				Object.assign(translation, { value, status: 'translated', updated_at: now });
			} else continue;
			touched.add(locale);
			stats.translations++;
		}
	}
	for (const row of nodes.values()) {
		if (!present.has(row.id) && !row.removed_at) {
			row.removed_at = now;
			stats.removed++;
		}
	}

	const codes = new Set([
		...locales.keys(),
		'en',
		...[...translations.values()].map((row) => row.locale)
	]);
	for (const code of codes) {
		const row = locales.get(code);
		const language = code.split('-')[0];
		const base = {
			code,
			name: display(code, 'en'),
			native_name: display(code, code),
			dir: LOCALIZATION_LOCALE_RTL.includes(language) ? 'rtl' : 'ltr',
			fallback: code === 'en' ? null : language !== code ? language : 'en',
			enabled: 1,
			revision: 0
		};
		const next = row ? { ...base, enabled: row.enabled, revision: row.revision } : base;
		if (touched.has(code)) next.revision++;
		locales.set(code, next);
	}

	return {
		tables: {
			locale: [...locales.values()],
			node: [...nodes.values()],
			translation: [...translations.values()]
		},
		stats
	};
}
