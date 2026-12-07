import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// The npm library uses svelte-package; SvelteKit and deployment belong to the site.
export default {
	preprocess: vitePreprocess(),
	onwarn(warning, defaultHandler) {
		const filename = warning.filename?.replace(/\\/g, '/') ?? '';
		if (warning.code === 'css_unused_selector' && filename.endsWith('.story.svelte')) return;
		if (process.env.CI && !process.env.SVELTE_WARNINGS_REPORT) {
			throw new Error(
				`Svelte warning ${warning.code} in ${filename}:${warning.start?.line ?? 0}: ${warning.message}`
			);
		}
		defaultHandler(warning);
	}
};
