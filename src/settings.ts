import { App, PluginSettingTab, Setting } from "obsidian";
import type SteamLibrarySyncPlugin from "./main";
import { getOwnedGames } from "./steamApi";
import { SteamApiError } from "./utils";

export interface SteamLibrarySyncSettings {
	apiKey: string;
	steamId64: string;
	autoSyncOnStartup: boolean;
	includePlayedFreeGames: boolean;
	downloadCovers: boolean;
	lastSyncedAt: string | null;
}

export const DEFAULT_SETTINGS: SteamLibrarySyncSettings = {
	apiKey: "",
	steamId64: "",
	autoSyncOnStartup: false,
	includePlayedFreeGames: true,
	downloadCovers: true,
	lastSyncedAt: null,
};

export class SteamSettingTab extends PluginSettingTab {
	plugin: SteamLibrarySyncPlugin;
	private statusEl: HTMLElement | null = null;

	constructor(app: App, plugin: SteamLibrarySyncPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl("h2", { text: "Steam Library Sync" });

		new Setting(containerEl)
			.setName("Cle API Steam")
			.setDesc("Obtenez votre cle sur steamcommunity.com/dev/apikey")
			.addText((text) =>
				text
					.setPlaceholder("XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX")
					.setValue(this.plugin.settings.apiKey)
					.onChange(async (value) => {
						this.plugin.settings.apiKey = value.trim();
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName("SteamID64")
			.setDesc("Identifiant numerique de votre profil Steam (17 chiffres)")
			.addText((text) =>
				text
					.setPlaceholder("76561198000000000")
					.setValue(this.plugin.settings.steamId64)
					.onChange(async (value) => {
						this.plugin.settings.steamId64 = value.trim();
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName("Synchronisation automatique au demarrage")
			.setDesc("Lance une synchronisation a chaque ouverture d'Obsidian")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.autoSyncOnStartup).onChange(async (value) => {
					this.plugin.settings.autoSyncOnStartup = value;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Inclure les jeux gratuits joues")
			.setDesc("Inclut les jeux free-to-play dans la synchronisation")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.includePlayedFreeGames).onChange(async (value) => {
					this.plugin.settings.includePlayedFreeGames = value;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(containerEl)
			.setName("Telecharger les illustrations")
			.setDesc("Telecharge la jaquette de chaque jeu dans le vault")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.downloadCovers).onChange(async (value) => {
					this.plugin.settings.downloadCovers = value;
					await this.plugin.saveSettings();
				}),
			);

		const testSetting = new Setting(containerEl)
			.setName("Tester la connexion")
			.setDesc("Verifie la cle API et le SteamID64 avant de lancer une synchronisation complete");

		this.statusEl = testSetting.controlEl.createDiv({ cls: "steam-library-sync-status" });

		testSetting.addButton((button) =>
			button.setButtonText("Test connection").onClick(async () => {
				button.setDisabled(true);
				this.setStatus("Test en cours...", null);
				try {
					const games = await getOwnedGames(
						this.plugin.settings.apiKey,
						this.plugin.settings.steamId64,
						this.plugin.settings.includePlayedFreeGames,
					);
					this.setStatus(`Connexion reussie : ${games.length} jeux trouves.`, true);
				} catch (e) {
					this.setStatus(this.describeError(e), false);
				} finally {
					button.setDisabled(false);
				}
			}),
		);
	}

	private describeError(e: unknown): string {
		if (e instanceof SteamApiError) {
			switch (e.kind) {
				case "invalid-key":
					return "Cle API invalide.";
				case "invalid-steamid":
					return e.message;
				case "private-profile":
					return "Profil prive : passez 'Details du jeu' en public dans les parametres de confidentialite Steam.";
				case "network":
					return "Erreur reseau : verifiez votre connexion internet.";
				default:
					return e.message;
			}
		}
		return `Erreur inattendue : ${(e as Error).message}`;
	}

	private setStatus(message: string, success: boolean | null): void {
		if (!this.statusEl) return;
		this.statusEl.setText(message);
		this.statusEl.removeClass("is-success");
		this.statusEl.removeClass("is-error");
		if (success === true) this.statusEl.addClass("is-success");
		if (success === false) this.statusEl.addClass("is-error");
	}
}
