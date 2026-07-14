export class ConfigError extends Error {}

export class SteamApiError extends Error {
	constructor(
		message: string,
		public readonly kind: "invalid-key" | "invalid-steamid" | "private-profile" | "network" | "unknown" | "cookie-expired",
	) {
		super(message);
	}
}

export class RateLimitError extends Error {}

export function delay(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export function sanitizeFilename(name: string): string {
	return name.replace(/[\\/:*?"<>|]/g, "-").trim();
}
