import { normalizePath, type App } from "obsidian";
import { BASE_FILE_PATH, LIBRARY_FOLDER } from "./constants";

const BASE_TEMPLATE_CONTENT = `filters:
  and:
    - file.inFolder("${LIBRARY_FOLDER}")
    - 'file.ext == "md"'
formulas:
  playtime: '(steam_playtime_forever / 60).floor().toString() + "h " + (steam_playtime_forever - (steam_playtime_forever / 60).floor() * 60).toString() + "m"'
properties:
  formula.playtime:
    displayName: Temps de jeu
views:
  - type: table
    name: Tableau
    order:
      - file.name
      - formula.playtime
      - steam_tags
    sort:
      - property: steam_playtime_forever
        direction: DESC
  - type: cards
    name: Illustrations
    image: note.steam_cover
    sort:
      - property: steam_playtime_forever
        direction: DESC
`;

export async function ensureBaseFile(app: App): Promise<void> {
	const path = normalizePath(BASE_FILE_PATH);
	if (!app.vault.getAbstractFileByPath(path)) {
		await app.vault.create(path, BASE_TEMPLATE_CONTENT);
	}
}
