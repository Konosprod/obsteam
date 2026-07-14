import { copyFileSync, mkdirSync, existsSync } from "fs";
import process from "process";

const outdir = process.env.OBSIDIAN_PLUGIN_OUTDIR || "dist";

if (!existsSync(outdir)) {
	mkdirSync(outdir, { recursive: true });
}

for (const file of ["manifest.json", "versions.json", "styles.css"]) {
	copyFileSync(file, `${outdir}/${file}`);
}
