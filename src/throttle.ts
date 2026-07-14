import { RateLimitError, delay } from "./utils";

export interface ThrottleOptions {
	delayMs: number;
	maxRetries?: number;
	onProgress?: (done: number, total: number) => void;
}

export async function runThrottled<TItem, TResult>(
	items: TItem[],
	worker: (item: TItem) => Promise<TResult>,
	options: ThrottleOptions,
): Promise<(TResult | null)[]> {
	const { delayMs, maxRetries = 5, onProgress } = options;
	const results: (TResult | null)[] = [];

	for (const [i, item] of items.entries()) {
		let backoffMs = 5000;
		let result: TResult | null = null;

		for (let attempt = 0; attempt <= maxRetries; attempt++) {
			try {
				result = await worker(item);
				break;
			} catch (e) {
				if (!(e instanceof RateLimitError) || attempt === maxRetries) {
					result = null;
					break;
				}
				await delay(Math.min(backoffMs, 60000));
				backoffMs *= 2;
			}
		}

		results.push(result);
		onProgress?.(i + 1, items.length);
		if (i < items.length - 1) await delay(delayMs);
	}

	return results;
}
