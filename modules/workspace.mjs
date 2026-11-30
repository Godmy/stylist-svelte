import { fileURLToPath } from 'node:url';
import { moduleAliases, moduleSources, readModules } from '../scripts/prepare-module-sources.mjs';

export const libraryRoot = fileURLToPath(new URL('../', import.meta.url));
export const workspaceRegistry = readModules(libraryRoot);
export const workspaceSources = () => moduleSources(libraryRoot, { modules: 'all', exclude: '' });
export const workspaceAliases = () => moduleAliases(libraryRoot, { modules: 'all', exclude: '' });
