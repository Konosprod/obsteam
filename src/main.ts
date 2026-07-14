import { Notice, Plugin, type TFile } from "obsidian";
import { downloadCover } from "./coverArt";
import { DEFAULT_SETTINGS, SteamSettingTab, type SteamLibrarySyncSettings } from "./settings";
import { getStoreItems } from "./steamApi";
import { syncLibrary } from "./sync";

export default class SteamLibrarySyncPlugin extends Plugin {
	settings: SteamLibrarySyncSettings = DEFAULT_SETTINGS;
	private isSyncing = false;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.addSettingTab(new SteamSettingTab(this.app, this));

		this.addCommand({
			id: "sync-steam-library",
			name: "Synchroniser la bibliotheque Steam",
			callback: () => this.runLibrarySync(),
		});

		this.addCommand({
			id: "redownload-cover",
			name: "Retelecharger la cover du jeu actif",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				const appid = file ? this.app.metadataCache.getFileCache(file)?.frontmatter?.steam_appid : undefined;
				if (typeof appid !== "number") return false;
				if (!checking) {
					this.redownloadCover(file as TFile, appid);
				}
				return true;
			},
		});

		this.app.workspace.onLayoutReady(() => {
			const hasCredentials =
				this.settings.authMode === "cookie"
					? !!this.settings.steamLoginSecure
					: !!(this.settings.apiKey && this.settings.steamId64);
			if (this.settings.autoSyncOnStartup && hasCredentials) {
				this.runLibrarySync();
			}
		});
	}

	async redownloadCover(file: TFile, appid: number): Promise<void> {
		new Notice(`Telechargement de la cover pour l'appid ${appid}...`);
		const items = await getStoreItems([appid]);
		const item = items.get(appid);
		const path = await downloadCover(this.app, appid, {
			force: true,
			coverUrl: item?.coverUrl,
			fallbackImageUrl: item?.headerUrl,
		});
		await this.app.fileManager.processFrontMatter(file, (fm) => {
			if (path) fm.steam_cover = `[[${path}]]`;
			else delete fm.steam_cover;
		});
		new Notice(path ? "Cover mise a jour." : "Aucune illustration disponible pour ce jeu sur Steam.");
	}

	async runLibrarySync(): Promise<void> {
		if (this.isSyncing) {
			new Notice("Steam sync : une synchronisation est deja en cours.");
			return;
		}
		this.isSyncing = true;
		try {
			await syncLibrary(this.app, this.settings, () => this.saveSettings());
		} catch {
			// l'erreur est deja notifiee a l'utilisateur par syncLibrary
		} finally {
			this.isSyncing = false;
		}
	}

	onunload(): void {
		// rien a nettoyer pour l'instant
	}

	async loadSettings(): Promise<void> {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
