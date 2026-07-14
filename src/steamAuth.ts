import { remote } from "electron";
import { Modal, type App } from "obsidian";
import { STEAM_ID_64_PATTERN, STEAM_LOGIN_PARTITION, STEAM_LOGIN_URL } from "./constants";

export type SteamLoginResult =
	| { status: "success"; steamLoginSecure: string; steamId64: string }
	| { status: "cancelled" }
	| { status: "error"; message: string };

export function parseSteamId64FromCookie(cookieValue: string): string | null {
	// La valeur est stockee URL-encodee ("%7C%7C" pour "||") ; le jeton apres le
	// separateur est desormais un JWT (3 segments), pas le token hex 40 caracteres
	// historique - seul le SteamID64 en tete nous interesse ici.
	let decoded: string;
	try {
		decoded = decodeURIComponent(cookieValue);
	} catch {
		return null;
	}
	const id = decoded.split("||")[0];
	return id && STEAM_ID_64_PATTERN.test(id) ? id : null;
}

async function getStoredSteamLoginCookie(): Promise<string | null> {
	const session = remote.session.fromPartition(STEAM_LOGIN_PARTITION);
	const cookies = await session.cookies.get({ name: "steamLoginSecure", domain: "steamcommunity.com" });
	return cookies[0]?.value ?? null;
}

export class SteamLoginModal extends Modal {
	private reported = false;
	private pollHandle: number | null = null;
	private readonly onResult: (result: SteamLoginResult) => void;

	constructor(app: App, onResult: (result: SteamLoginResult) => void) {
		super(app);
		this.onResult = onResult;
	}

	onOpen(): void {
		this.titleEl.setText("Connexion a Steam");
		this.modalEl.addClass("steam-login-modal");
		this.contentEl.createEl("p", {
			text: "Connectez-vous avec votre compte Steam ci-dessous. Cette fenetre se fermera automatiquement une fois la connexion detectee.",
		});

		const webview = document.createElement("webview");
		webview.setAttribute("partition", STEAM_LOGIN_PARTITION);
		webview.setAttribute("src", STEAM_LOGIN_URL);
		webview.addClass("steam-login-webview");
		this.contentEl.appendChild(webview);

		webview.addEventListener("did-navigate", this.check);
		webview.addEventListener("did-navigate-in-page", this.check);
		this.pollHandle = window.setInterval(this.check, 1500);
	}

	private check = async (): Promise<void> => {
		if (this.reported) return;
		let cookie: string | null;
		try {
			cookie = await getStoredSteamLoginCookie();
		} catch (e) {
			this.reported = true;
			if (this.pollHandle !== null) window.clearInterval(this.pollHandle);
			this.onResult({ status: "error", message: (e as Error).message });
			this.close();
			return;
		}
		if (!cookie) return;
		const steamId64 = parseSteamId64FromCookie(cookie);
		if (!steamId64) return;

		this.reported = true;
		if (this.pollHandle !== null) window.clearInterval(this.pollHandle);
		this.onResult({ status: "success", steamLoginSecure: cookie, steamId64 });
		this.close();
	};

	onClose(): void {
		if (this.pollHandle !== null) window.clearInterval(this.pollHandle);
		this.contentEl.empty();
		if (!this.reported) {
			this.reported = true;
			this.onResult({ status: "cancelled" });
		}
	}
}

export function openSteamLoginModal(app: App): Promise<SteamLoginResult> {
	return new Promise((resolve) => {
		new SteamLoginModal(app, resolve).open();
	});
}
