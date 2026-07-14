import { requestUrl } from "obsidian";
import { STEAM_API_BASE, STEAM_SHARED_CDN_BASE, STEAM_TAG_DICTIONARY_URL, STORE_ASSETS_CHUNK_SIZE } from "./constants";
import { SteamApiError } from "./utils";
import type { GetOwnedGamesResponse, SteamOwnedGame, StoreBrowseAssets, StoreBrowseResponse, StoreItemInfo } from "./types";

const STEAM_ID_64_PATTERN = /^\d{17}$/;
const TAGS_PER_GAME = 15;

export async function getOwnedGames(
	apiKey: string,
	steamId64: string,
	includePlayedFreeGames: boolean,
): Promise<SteamOwnedGame[]> {
	if (!STEAM_ID_64_PATTERN.test(steamId64)) {
		throw new SteamApiError("SteamID64 invalide : il doit contenir exactement 17 chiffres.", "invalid-steamid");
	}

	const url =
		`${STEAM_API_BASE}/IPlayerService/GetOwnedGames/v0001/` +
		`?key=${encodeURIComponent(apiKey)}` +
		`&steamid=${encodeURIComponent(steamId64)}` +
		`&format=json&include_appinfo=true` +
		`&include_played_free_games=${includePlayedFreeGames ? "true" : "false"}`;

	let response;
	try {
		response = await requestUrl({ url, throw: false });
	} catch (e) {
		throw new SteamApiError(`Erreur reseau lors de l'appel a GetOwnedGames: ${(e as Error).message}`, "network");
	}

	if (response.status === 401 || response.status === 403) {
		throw new SteamApiError("Cle API Steam invalide.", "invalid-key");
	}
	if (response.status !== 200) {
		throw new SteamApiError(`GetOwnedGames a echoue (HTTP ${response.status}).`, "unknown");
	}

	const body = response.json as GetOwnedGamesResponse;
	const games = body?.response?.games;
	if (!games || games.length === 0) {
		throw new SteamApiError(
			"Aucun jeu trouve. Verifiez que le parametre de confidentialite 'Details du jeu' est public sur votre profil Steam.",
			"private-profile",
		);
	}
	return games;
}

export async function getTagDictionary(): Promise<Map<number, string>> {
	const dictionary = new Map<number, string>();
	const response = await requestUrl({ url: STEAM_TAG_DICTIONARY_URL, throw: false });
	if (response.status !== 200) return dictionary;

	const body = response.json as { tagid: number; name: string }[];
	for (const tag of body ?? []) {
		dictionary.set(tag.tagid, tag.name);
	}
	return dictionary;
}

function buildAssetUrl(assets: StoreBrowseAssets, filename?: string): string | undefined {
	if (!filename) return undefined;
	return `${STEAM_SHARED_CDN_BASE}/${assets.asset_url_format.replace("${FILENAME}", filename)}`;
}

// Recupere en quelques appels batches (au lieu d'un par jeu) le statut jeu/non-jeu,
// les tags communautaires (avec leur poids) et les visuels de chaque jeu via l'API
// interne de la boutique Steam (IStoreBrowseService), qui accepte plusieurs centaines
// d'appids par requete.
export async function getStoreItems(appids: number[]): Promise<Map<number, StoreItemInfo>> {
	const result = new Map<number, StoreItemInfo>();

	for (let i = 0; i < appids.length; i += STORE_ASSETS_CHUNK_SIZE) {
		const chunk = appids.slice(i, i + STORE_ASSETS_CHUNK_SIZE);
		const input = {
			ids: chunk.map((appid) => ({ appid })),
			context: { language: "english", country_code: "US" },
			data_request: { include_assets: true, include_tag_count: TAGS_PER_GAME },
		};
		const url = `${STEAM_API_BASE}/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`;

		const response = await requestUrl({ url, throw: false });
		if (response.status !== 200) continue;

		const body = response.json as StoreBrowseResponse;
		for (const item of body?.response?.store_items ?? []) {
			const assets = item.assets;
			result.set(item.appid, {
				isGame: item.type === 0,
				tagIds: item.tags?.map((t) => t.tagid) ?? [],
				coverUrl: assets ? buildAssetUrl(assets, assets.library_capsule_2x ?? assets.library_capsule) : undefined,
				headerUrl: assets ? buildAssetUrl(assets, assets.header_2x ?? assets.header) : undefined,
			});
		}
	}

	return result;
}
