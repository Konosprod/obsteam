import { requestUrl } from "obsidian";
import { STEAM_COMMUNITY_BASE } from "./constants";
import { parseSteamId64FromCookie } from "./steamAuth";
import type { SteamOwnedGame } from "./types";
import { SteamApiError } from "./utils";

interface RawCommunityGameNew {
	appid: number;
	name: string;
	playtime_forever: number;
}

interface RawCommunityGameLegacy {
	appid: number;
	name: string;
	hours?: string;
	hours_forever?: string;
}

interface ReactQueryEntry {
	queryKey?: unknown[];
	state?: { data?: unknown };
}

function parseHoursToMinutes(raw?: string): number {
	if (!raw) return 0;
	const hours = Number.parseFloat(raw.replace(/,/g, ""));
	return Number.isFinite(hours) ? Math.round(hours * 60) : 0;
}

// Scanner de profondeur de crochets/accolades, conscient des chaines litterales :
// une regex non-gourmande s'arreterait au premier "]" rencontre, potentiellement a
// l'interieur d'un objet imbrique, tronquant silencieusement le JSON.
function scanBalanced(text: string, start: number): number {
	let depth = 0;
	let inString = false;
	let escaped = false;
	for (let i = start; i < text.length; i++) {
		const ch = text[i];
		if (inString) {
			if (escaped) escaped = false;
			else if (ch === "\\") escaped = true;
			else if (ch === '"') inString = false;
			continue;
		}
		if (ch === '"') inString = true;
		else if (ch === "[" || ch === "{") depth++;
		else if (ch === "]" || ch === "}") {
			depth--;
			if (depth === 0) return i;
		}
	}
	return -1;
}

function extractJsonArrayAfter(text: string, marker: string): unknown[] | null {
	const markerIndex = text.indexOf(marker);
	if (markerIndex === -1) return null;
	const start = text.indexOf("[", markerIndex);
	if (start === -1) return null;
	const end = scanBalanced(text, start);
	if (end === -1) return null;
	try {
		return JSON.parse(text.slice(start, end + 1));
	} catch {
		return null;
	}
}

// Methode historique : Steam servait autrefois un simple `var rgGames = [...]` en clair
// dans la page profil. Certains comptes/regions peuvent encore recevoir cette version -
// on la garde comme repli.
function extractViaLegacyRgGames(html: string): SteamOwnedGame[] | null {
	const raw = extractJsonArrayAfter(html, "var rgGames") as RawCommunityGameLegacy[] | null;
	if (!raw) return null;
	return raw.map((g) => ({
		appid: g.appid,
		name: g.name,
		playtime_forever: parseHoursToMinutes(g.hours_forever),
		playtime_2weeks: g.hours ? parseHoursToMinutes(g.hours) : undefined,
	}));
}

// La page profil "games" de Steam est desormais (majoritairement) une appli React SSR :
// les donnees sont imbriquees dans `window.SSR.renderContext = JSON.parse("...")`, elle-
// meme un cache React Query doublement encode en JSON :
//   renderContext (JSON #1) -> queryData (string, JSON #2) -> queries[] ->
//   la query dont queryKey[0] === "OwnedGames" -> state.data = tableau des jeux.
// Chaque etape est un JSON.parse standard une fois le texte correctement isole - le seul
// endroit necessitant un parsing manuel est l'extraction de l'argument-string du premier
// JSON.parse(" ... ") depuis le HTML brut (voir extractRenderContextString).
function extractRenderContextString(html: string): string | null {
	const markerIdx = html.indexOf("window.SSR.renderContext");
	if (markerIdx === -1) return null;

	const callIdx = html.indexOf('JSON.parse("', markerIdx);
	if (callIdx === -1) return null;
	const strStart = callIdx + 'JSON.parse("'.length;

	let i = strStart;
	let escaped = false;
	while (i < html.length) {
		const ch = html[i];
		if (escaped) {
			escaped = false;
			i++;
			continue;
		}
		if (ch === "\\") {
			escaped = true;
			i++;
			continue;
		}
		if (ch === '"') break;
		i++;
	}
	if (i >= html.length) return null;

	return html.slice(strStart, i);
}

function extractViaReactQueryCache(html: string): SteamOwnedGame[] | null {
	const rawEscaped = extractRenderContextString(html);
	if (!rawEscaped) return null;

	try {
		const jsonText = JSON.parse(`"${rawEscaped}"`) as string;
		const renderContext = JSON.parse(jsonText) as { queryData?: string };
		if (!renderContext.queryData) return null;

		const queryData = JSON.parse(renderContext.queryData) as { queries?: ReactQueryEntry[] };
		const ownedGamesQuery = queryData.queries?.find(
			(q) => Array.isArray(q.queryKey) && q.queryKey[0] === "OwnedGames",
		);
		const data = ownedGamesQuery?.state?.data;
		if (!Array.isArray(data)) return null;

		return (data as RawCommunityGameNew[]).map((g) => ({
			appid: g.appid,
			name: g.name,
			playtime_forever: g.playtime_forever,
		}));
	} catch {
		return null;
	}
}

export async function getOwnedGamesViaCookie(steamLoginSecure: string): Promise<SteamOwnedGame[]> {
	const steamId64 = parseSteamId64FromCookie(steamLoginSecure);
	if (!steamId64) {
		throw new SteamApiError("Cookie Steam invalide ou expire.", "cookie-expired");
	}

	const url = `${STEAM_COMMUNITY_BASE}/profiles/${steamId64}/games?tab=all&l=english`;
	let response;
	try {
		response = await requestUrl({
			url,
			headers: { Cookie: `steamLoginSecure=${steamLoginSecure}` },
			throw: false,
		});
	} catch (e) {
		throw new SteamApiError(`Erreur reseau lors de la recuperation du profil : ${(e as Error).message}`, "network");
	}

	if (response.status !== 200) {
		throw new SteamApiError(`Recuperation du profil Steam echouee (HTTP ${response.status}).`, "unknown");
	}

	// Capture response.text once into a local variable before any scanning/slicing: repeatedly
	// accessing it as a property inside a hot loop was observed to be catastrophically slow.
	const html = response.text;
	const games = extractViaReactQueryCache(html) ?? extractViaLegacyRgGames(html);
	if (!games) {
		throw new SteamApiError(
			"Impossible de recuperer la bibliotheque via ce cookie. Reconnectez-vous via le bouton 'Se connecter a Steam'.",
			"cookie-expired",
		);
	}

	// Contrairement a getOwnedGames() (API officielle), un tableau vide ici n'est pas une
	// erreur : on est authentifie en tant que proprietaire du profil, donc pas d'ambiguite
	// "profil prive" - vide signifie une bibliotheque reellement vide.
	return games;
}
