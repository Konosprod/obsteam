import { normalizePath, requestUrl, type App } from "obsidian";
import { COVERS_FOLDER } from "./constants";

async function ensureCoversFolder(app: App): Promise<void> {
	const normalized = normalizePath(COVERS_FOLDER);
	if (!app.vault.getAbstractFileByPath(normalized)) {
		await app.vault.createFolder(normalized);
	}
}

async function tryDownload(url: string): Promise<ArrayBuffer | null> {
	const response = await requestUrl({ url, throw: false });
	if (response.status !== 200) return null;
	return response.arrayBuffer;
}

export async function downloadCover(
	app: App,
	appid: number,
	options?: { force?: boolean; coverUrl?: string; fallbackImageUrl?: string },
): Promise<string | null> {
	await ensureCoversFolder(app);
	const path = normalizePath(`${COVERS_FOLDER}/${appid}.jpg`);

	const existing = app.vault.getAbstractFileByPath(path);
	if (existing) {
		if (!options?.force) return path;
		await app.vault.delete(existing);
	}

	// coverUrl (portrait, resolu via IStoreBrowseService) est prioritaire ; fallbackImageUrl
	// (header_image, format paysage) n'est utilise que si le jeu n'a pas d'image portrait.
	const buffer =
		(options?.coverUrl && (await tryDownload(options.coverUrl))) ||
		(options?.fallbackImageUrl && (await tryDownload(options.fallbackImageUrl))) ||
		null;
	if (!buffer) return null;

	await app.vault.createBinary(path, buffer);
	return path;
}
