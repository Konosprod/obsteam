import { Notice, normalizePath, type App, type TFile } from "obsidian";
import { ensureBaseFile } from "./baseTemplate";
import { getOwnedGamesViaCookie } from "./communityScrape";
import { LIBRARY_FOLDER } from "./constants";
import { downloadCover } from "./coverArt";
import { mergeManagedFrontmatter } from "./frontmatter";
import { buildAppidIndex } from "./noteIndex";
import { getOwnedGames, getStoreItems, getTagDictionary } from "./steamApi";
import { runThrottled } from "./throttle";
import type { SteamLibrarySyncSettings } from "./settings";
import type { GameRecord, SteamOwnedGame, SyncResult } from "./types";
import { ConfigError, SteamApiError, sanitizeFilename } from "./utils";

const COVER_DOWNLOAD_DELAY_MS = 200;

interface EnrichedGame {
	record: GameRecord;
	isNonGame: boolean;
	tagsFailed: boolean;
	coverUrl?: string;
	headerUrl?: string;
}

async function enrichLibrary(games: GameRecord[]): Promise<EnrichedGame[]> {
	const [tagDictionary, storeItems] = await Promise.all([getTagDictionary(), getStoreItems(games.map((g) => g.appid))]);

	return games.map((record) => {
		const item = storeItems.get(record.appid);
		if (!item) {
			return { record, isNonGame: false, tagsFailed: true };
		}
		const tags = item.tagIds.map((id) => tagDictionary.get(id)).filter((name): name is string => !!name);
		return {
			record: { ...record, tags },
			isNonGame: !item.isGame,
			tagsFailed: false,
			coverUrl: item.coverUrl,
			headerUrl: item.headerUrl,
		};
	});
}

async function ensureFolder(app: App, path: string): Promise<void> {
	const normalized = normalizePath(path);
	if (!app.vault.getAbstractFileByPath(normalized)) {
		await app.vault.createFolder(normalized);
	}
}

async function findOrCreateNote(
	app: App,
	index: Map<number, TFile>,
	record: GameRecord,
): Promise<TFile> {
	const existing = index.get(record.appid);
	if (existing) return existing;

	const baseName = sanitizeFilename(record.name) || `game-${record.appid}`;
	let path = normalizePath(`${LIBRARY_FOLDER}/${baseName}.md`);
	if (app.vault.getAbstractFileByPath(path)) {
		path = normalizePath(`${LIBRARY_FOLDER}/${baseName} (${record.appid}).md`);
	}
	return app.vault.create(path, "");
}

export async function runSync(
	app: App,
	settings: SteamLibrarySyncSettings,
	games: GameRecord[],
): Promise<SyncResult> {
	await ensureFolder(app, LIBRARY_FOLDER);
	const index = buildAppidIndex(app, LIBRARY_FOLDER);

	const result: SyncResult = { total: games.length, created: 0, updated: 0, failedTags: [], failedCovers: [] };

	for (const record of games) {
		const existedBefore = index.has(record.appid);
		const file = await findOrCreateNote(app, index, record);
		await mergeManagedFrontmatter(app, file, record);
		if (existedBefore) result.updated++;
		else result.created++;
	}

	settings.lastSyncedAt = new Date().toISOString();
	return result;
}

export async function syncLibrary(
	app: App,
	settings: SteamLibrarySyncSettings,
	saveSettings: () => Promise<void>,
): Promise<void> {
	if (settings.authMode === "cookie") {
		if (!settings.steamLoginSecure) {
			new Notice("Steam sync : connectez-vous a votre compte Steam dans les parametres du plugin.");
			throw new ConfigError("missing cookie");
		}
	} else if (!settings.apiKey || !settings.steamId64) {
		new Notice("Steam sync : renseignez votre cle API et votre SteamID64 dans les parametres du plugin.");
		throw new ConfigError("missing configuration");
	}

	const notice = new Notice("Steam sync : recuperation de la bibliotheque...", 0);
	try {
		const ownedGames: SteamOwnedGame[] =
			settings.authMode === "cookie"
				? await getOwnedGamesViaCookie(settings.steamLoginSecure as string)
				: await getOwnedGames(settings.apiKey, settings.steamId64, settings.includePlayedFreeGames);
		const baseGames: GameRecord[] = ownedGames.map((g) => ({
			appid: g.appid,
			name: g.name,
			playtimeForever: g.playtime_forever,
			playtime2Weeks: g.playtime_2weeks,
		}));

		notice.setMessage("Steam sync : recuperation des tags et illustrations...");
		const enriched = await enrichLibrary(baseGames);

		const filtered = enriched.filter((e) => !e.isNonGame);
		const failedTags = filtered.filter((e) => e.tagsFailed).map((e) => e.record);
		const failedCovers: GameRecord[] = [];

		let games = filtered.map((e) => e.record);

		if (settings.downloadCovers) {
			const covers = await runThrottled(
				filtered,
				(e) => downloadCover(app, e.record.appid, { coverUrl: e.coverUrl, fallbackImageUrl: e.headerUrl }),
				{
					delayMs: COVER_DOWNLOAD_DELAY_MS,
					onProgress: (done, total) => notice.setMessage(`Steam sync : telechargement des illustrations (${done}/${total})...`),
				},
			);
			games = filtered.map((e, i) => {
				const coverPath = covers[i];
				if (!coverPath) {
					failedCovers.push(e.record);
					return e.record;
				}
				return { ...e.record, coverPath };
			});
		}

		notice.setMessage(`Steam sync : ecriture de ${games.length} notes...`);
		const result = await runSync(app, settings, games);
		result.failedTags = failedTags.map((g) => ({ appid: g.appid, name: g.name }));
		result.failedCovers = failedCovers.map((g) => ({ appid: g.appid, name: g.name }));
		await ensureBaseFile(app);
		await saveSettings();

		notice.hide();
		let summary = `Steam sync terminee : ${result.total} jeux (${result.created} nouveaux, ${result.updated} mis a jour).`;
		if (result.failedTags.length > 0) {
			summary += ` Tags indisponibles pour ${result.failedTags.length} jeu(x).`;
		}
		if (result.failedCovers.length > 0) {
			summary += ` Illustrations indisponibles pour ${result.failedCovers.length} jeu(x).`;
		}
		new Notice(summary);
	} catch (e) {
		notice.hide();
		if (e instanceof SteamApiError) {
			new Notice(`Steam sync : ${e.message}`);
		} else {
			new Notice(`Steam sync : erreur inattendue (${(e as Error).message}).`);
		}
		throw e;
	}
}
