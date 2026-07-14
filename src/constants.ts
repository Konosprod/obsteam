export const PLUGIN_ID = "steam-library-sync";

export const LIBRARY_FOLDER = "SteamLibrary";
export const COVERS_FOLDER = `${LIBRARY_FOLDER}/covers`;
export const BASE_FILE_PATH = `${LIBRARY_FOLDER}/Games.base`;

export const STEAM_API_BASE = "https://api.steampowered.com";
export const STEAM_SHARED_CDN_BASE = "https://shared.steamstatic.com/store_item_assets";
export const STEAM_TAG_DICTIONARY_URL = "https://store.steampowered.com/tagdata/populartags/english";
export const STEAM_COMMUNITY_BASE = "https://steamcommunity.com";
export const STEAM_LOGIN_URL = `${STEAM_COMMUNITY_BASE}/login/home/?goto=/my/games/?tab=all`;
export const STEAM_LOGIN_PARTITION = "persist:steam-library-sync-login";

export const STEAM_ID_64_PATTERN = /^\d{17}$/;

export const STORE_ASSETS_CHUNK_SIZE = 300;
