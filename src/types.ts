export interface SteamOwnedGame {
	appid: number;
	name: string;
	playtime_forever: number;
	playtime_2weeks?: number;
	img_icon_url?: string;
}

export interface GetOwnedGamesResponse {
	response: {
		game_count?: number;
		games?: SteamOwnedGame[];
	};
}

export interface StoreBrowseAssets {
	asset_url_format: string;
	library_capsule_2x?: string;
	library_capsule?: string;
	header_2x?: string;
	header?: string;
}

export interface StoreBrowseItem {
	appid: number;
	type?: number;
	tags?: { tagid: number; weight: number }[];
	assets?: StoreBrowseAssets;
}

export interface StoreBrowseResponse {
	response: {
		store_items?: StoreBrowseItem[];
	};
}

export interface StoreItemInfo {
	isGame: boolean;
	tagIds: number[];
	coverUrl?: string;
	headerUrl?: string;
}

export interface GameRecord {
	appid: number;
	name: string;
	playtimeForever: number;
	playtime2Weeks?: number;
	tags?: string[];
	coverPath?: string;
}

export interface SyncResult {
	total: number;
	created: number;
	updated: number;
	failedTags: { appid: number; name: string }[];
	failedCovers: { appid: number; name: string }[];
}
