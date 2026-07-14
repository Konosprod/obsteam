import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import { getOwnedGamesViaCookie } from "./communityScrape";
import type SteamLibrarySyncPlugin from "./main";
import { openSteamLoginModal, parseSteamId64FromCookie } from "./steamAuth";
import { getOwnedGames } from "./steamApi";
import { SteamApiError } from "./utils";

export type SteamAuthMode = "apiKey" | "cookie";

export interface SteamLibrarySyncSettings {
	authMode: SteamAuthMode;
	apiKey: string;
	steamId64: string;
	steamLoginSecure: string | null;
	autoSyncOnStartup: boolean;
	includePlayedFreeGames: boolean;
	downloadCovers: boolean;
	lastSyncedAt: string | null;
}

export const DEFAULT_SETTINGS: SteamLibrarySyncSettings = {
	authMode: "apiKey",
	apiKey: "",
	steamId64: "",
	steamLoginSecure: null,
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
			.setName("Mode d'authentification")
			.setDesc(
				"Cle API : necessite un profil Steam public. Connexion Steam : fonctionne meme si votre profil est prive (uniquement pour votre propre compte).",
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("apiKey", "Cle API (profil public)")
					.addOption("cookie", "Connexion Steam (profil prive)")
					.setValue(this.plugin.settings.authMode)
					.onChange(async (value) => {
						this.plugin.settings.authMode = value as SteamAuthMode;
						await this.plugin.saveSettings();
						this.display();
					}),
			);

		if (this.plugin.settings.authMode === "apiKey") {
			this.displayApiKeyMode(containerEl);
		} else {
			this.displayCookieMode(containerEl);
		}

		new Setting(containerEl)
			.setName("Synchronisation automatique au demarrage")
			.setDesc("Lance une synchronisation a chaque ouverture d'Obsidian")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.autoSyncOnStartup).onChange(async (value) => {
					this.plugin.settings.autoSyncOnStartup = value;
					await this.plugin.saveSettings();
				}),
			);

		if (this.plugin.settings.authMode === "apiKey") {
			new Setting(containerEl)
				.setName("Inclure les jeux gratuits joues")
				.setDesc("Inclut les jeux free-to-play dans la synchronisation")
				.addToggle((toggle) =>
					toggle.setValue(this.plugin.settings.includePlayedFreeGames).onChange(async (value) => {
						this.plugin.settings.includePlayedFreeGames = value;
						await this.plugin.saveSettings();
					}),
				);
		}

		new Setting(containerEl)
			.setName("Telecharger les illustrations")
			.setDesc("Telecharge la jaquette de chaque jeu dans le vault")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.downloadCovers).onChange(async (value) => {
					this.plugin.settings.downloadCovers = value;
					await this.plugin.saveSettings();
				}),
			);
	}

	private displayApiKeyMode(containerEl: HTMLElement): void {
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

	private displayCookieMode(containerEl: HTMLElement): void {
		const connectedId = this.plugin.settings.steamLoginSecure
			? parseSteamId64FromCookie(this.plugin.settings.steamLoginSecure)
			: null;

		const statusSetting = new Setting(containerEl)
			.setName("Statut de connexion")
			.setDesc(connectedId ? `Connecte en tant que ${connectedId}.` : "Non connecte.");

		statusSetting.addButton((button) =>
			button.setButtonText("Se connecter a Steam").onClick(async () => {
				button.setDisabled(true);
				try {
					const result = await openSteamLoginModal(this.app);
					if (result.status === "success") {
						this.plugin.settings.steamLoginSecure = result.steamLoginSecure;
						await this.plugin.saveSettings();
						this.display();
					} else if (result.status === "cancelled") {
						new Notice("Connexion annulee.");
					} else {
						new Notice(`Erreur de connexion Steam : ${result.message}`);
					}
				} finally {
					button.setDisabled(false);
				}
			}),
		);

		if (connectedId) {
			statusSetting.addButton((button) =>
				button.setButtonText("Se deconnecter").onClick(async () => {
					this.plugin.settings.steamLoginSecure = null;
					await this.plugin.saveSettings();
					this.display();
				}),
			);
		}

		const testSetting = new Setting(containerEl)
			.setName("Tester la connexion")
			.setDesc("Verifie que le cookie enregistre permet bien de recuperer votre bibliotheque");

		this.statusEl = testSetting.controlEl.createDiv({ cls: "steam-library-sync-status" });

		testSetting.addButton((button) =>
			button
				.setButtonText("Tester")
				.setDisabled(!this.plugin.settings.steamLoginSecure)
				.onClick(async () => {
					if (!this.plugin.settings.steamLoginSecure) return;
					button.setDisabled(true);
					this.setStatus("Test en cours...", null);
					try {
						const games = await getOwnedGamesViaCookie(this.plugin.settings.steamLoginSecure);
						this.setStatus(`Connexion reussie : ${games.length} jeux trouves.`, true);
					} catch (e) {
						this.setStatus(this.describeError(e), false);
					} finally {
						button.setDisabled(false);
					}
				}),
		);

		containerEl.createEl("p", {
			cls: "steam-library-sync-warning",
			text: "Ce mode enregistre un cookie de session Steam dans les donnees du plugin (meme niveau de sensibilite qu'une cle API, stockee en clair sur cet appareil). Ne l'utilisez pas sur un appareil partage ou non fiable.",
		});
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
				case "cookie-expired":
					return "Session Steam expiree : reconnectez-vous via le bouton 'Se connecter a Steam'.";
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
