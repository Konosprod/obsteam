import type { App, TFile } from "obsidian";

export function buildAppidIndex(app: App, libraryFolder: string): Map<number, TFile> {
	const index = new Map<number, TFile>();
	for (const file of app.vault.getMarkdownFiles()) {
		if (!file.path.startsWith(`${libraryFolder}/`)) continue;
		const appid = app.metadataCache.getFileCache(file)?.frontmatter?.steam_appid;
		if (typeof appid === "number") {
			index.set(appid, file);
		}
	}
	return index;
}
