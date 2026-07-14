import type { App, TFile } from "obsidian";
import type { GameRecord } from "./types";

export async function mergeManagedFrontmatter(app: App, file: TFile, record: GameRecord): Promise<void> {
	await app.fileManager.processFrontMatter(file, (fm) => {
		fm.steam_appid = record.appid;
		fm.steam_playtime_forever = record.playtimeForever;
		if (record.playtime2Weeks) {
			fm.steam_playtime_2weeks = record.playtime2Weeks;
		} else {
			delete fm.steam_playtime_2weeks;
		}
		if (record.tags) {
			fm.steam_tags = record.tags;
		}
		if (record.coverPath) {
			fm.steam_cover = `[[${record.coverPath}]]`;
		}
		fm.steam_last_synced = new Date().toISOString();
	});
}
