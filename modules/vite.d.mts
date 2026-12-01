import type { Plugin } from 'vite';
export function rebaseWorkspaceGlobs(code: string, root?: string, importer?: string): string;
export function workspaceSandbox(options?: { modules?: string }): Plugin;
