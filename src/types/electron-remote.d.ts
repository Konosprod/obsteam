declare module "electron" {
	interface ElectronCookie {
		name: string;
		value: string;
		domain?: string;
	}

	interface ElectronCookiesApi {
		get(filter: { name?: string; url?: string; domain?: string }): Promise<ElectronCookie[]>;
	}

	interface ElectronSession {
		cookies: ElectronCookiesApi;
	}

	interface ElectronWebContents {
		session: ElectronSession;
	}

	interface ElectronRemote {
		session: {
			fromPartition(partition: string): ElectronSession;
		};
		webContents: {
			fromId(id: number): ElectronWebContents | undefined;
		};
	}

	export const remote: ElectronRemote;
}

interface HTMLWebViewElement extends HTMLElement {
	src: string;
	getWebContentsId(): number;
}

interface HTMLElementTagNameMap {
	webview: HTMLWebViewElement;
}
