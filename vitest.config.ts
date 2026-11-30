import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import { fileURLToPath } from 'node:url';
import { moduleAliases } from './scripts/prepare-module-sources.mjs';
const root = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({
	plugins: [svelte(), svelteTesting()],
	resolve: {
		alias: {
			...moduleAliases(root),
			$stylist: fileURLToPath(new URL('./src/lib', import.meta.url)),
			'stylist-svelte': fileURLToPath(new URL('./src/lib', import.meta.url)),
			'$app/paths': fileURLToPath(new URL('./src/test/app-paths.ts', import.meta.url)),
			'stylist-test': fileURLToPath(new URL('./src/test', import.meta.url))
		},
		dedupe: ['svelte'],
		conditions: ['browser']
	},
	assetsInclude: ['**/*.vert', '**/*.frag'],
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}', 'modules/*/*/**/*.{test,spec}.{js,ts}'],
		// stylist-svelte-tools is a Node CLI with its own Vitest run (npm test in modules/sandbox/tools).
		exclude: ['**/node_modules/**', 'modules/sandbox/tools/**'],
		globals: true,
		environment: 'jsdom',
		setupFiles: ['./src/test/setup.ts'],
		coverage: {
			provider: 'v8',
			reporter: ['text', 'json', 'html', 'lcov'],
			exclude: [
				'**/node_modules/**',
				'**/dist/**',
				'**/coverage/**',
				'**/*.test.ts',
				'**/*.spec.ts'
			]
		}
	}
});
