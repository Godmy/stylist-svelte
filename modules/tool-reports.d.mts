import type { Plugin } from 'vite';
export function toolReports(
	root: string,
	options?: { createRepository?: (root: string) => unknown }
): Plugin;
