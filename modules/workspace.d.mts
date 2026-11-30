export interface WorkspaceModule {
	path: string;
	domains: string[];
	private?: boolean;
	sourceRoot?: string;
	domainRoot?: boolean;
	packageName?: string;
}
export const libraryRoot: string;
export const workspaceRegistry: Record<string, WorkspaceModule>;
export function workspaceSources(): Record<string, string>;
export function workspaceAliases(): Record<string, string>;
