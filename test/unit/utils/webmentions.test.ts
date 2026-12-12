import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WebmentionsChildren } from "@/types";

const mention = (overrides: Partial<WebmentionsChildren> & { "wm-id": number }) =>
	({
		type: "entry",
		author: { type: "card", name: "Someone", photo: "", url: "" },
		url: "https://example.com/reply",
		published: null,
		"wm-received": "2026-01-01T00:00:00Z",
		"wm-source": "https://example.com/reply",
		"wm-target": "https://weisgarden.surge.sh/posts/hello/",
		"wm-property": "like-of",
		"wm-private": false,
		...overrides,
	}) as WebmentionsChildren;

/** Re-imports the module so its in-memory promise cache and env config start fresh */
async function load(apiKey: string | undefined) {
	vi.resetModules();
	vi.doMock("astro:env/server", () => ({ WEBMENTION_API_KEY: apiKey }));
	const mod = await import("@/utils/webmentions");
	const { cacheDir } = await import("astro:config/server");
	return { ...mod, cacheFile: path.join(fileURLToPath(cacheDir), "webmentions.json") };
}

describe("filterWebmentions", () => {
	it("keeps likes, and mentions/replies that have text", async () => {
		const { filterWebmentions } = await load(undefined);
		const items = [
			mention({ "wm-id": 1, "wm-property": "like-of" }),
			mention({
				"wm-id": 2,
				"wm-property": "mention-of",
				content: { "content-type": "text/html", value: "hi", html: "", text: "hi" },
			}),
			mention({
				"wm-id": 3,
				"wm-property": "in-reply-to",
				content: { "content-type": "text/html", value: "yo", html: "", text: "yo" },
			}),
		];
		expect(filterWebmentions(items).map((m) => m["wm-id"])).toEqual([1, 2, 3]);
	});

	it("drops unsupported properties", async () => {
		const { filterWebmentions } = await load(undefined);
		const items = [
			mention({ "wm-id": 1, "wm-property": "repost-of" }),
			mention({ "wm-id": 2, "wm-property": "bookmark-of" }),
		];
		expect(filterWebmentions(items)).toEqual([]);
	});

	it("drops mentions and replies without text content", async () => {
		const { filterWebmentions } = await load(undefined);
		const items = [
			mention({ "wm-id": 1, "wm-property": "mention-of" }),
			mention({
				"wm-id": 2,
				"wm-property": "in-reply-to",
				content: { "content-type": "text/html", value: "", html: "<p></p>", text: "" },
			}),
		];
		expect(filterWebmentions(items)).toEqual([]);
	});
});

describe("getWebmentionsForUrl", () => {
	const target = "https://weisgarden.surge.sh/posts/hello/";
	let fetchMock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
	});

	afterEach(async () => {
		const { cacheDir } = await import("astro:config/server");
		fs.rmSync(path.join(fileURLToPath(cacheDir), "webmentions.json"), { force: true });
	});

	it("returns nothing and skips the network without an API key", async () => {
		const { getWebmentionsForUrl } = await load(undefined);
		expect(await getWebmentionsForUrl(target)).toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("fetches, filters, caches and returns mentions for the url", async () => {
		const { getWebmentionsForUrl, cacheFile } = await load("secret");
		fetchMock.mockResolvedValue({
			ok: true,
			json: async () => ({
				type: "feed",
				name: "Webmentions",
				children: [
					mention({ "wm-id": 1 }),
					mention({ "wm-id": 2, "wm-target": "https://weisgarden.surge.sh/other/" }),
					mention({ "wm-id": 3, "wm-property": "repost-of" }),
				],
			}),
		});

		const result = await getWebmentionsForUrl(target);

		expect(result.map((m) => m["wm-id"])).toEqual([1]);
		const url = new URL(fetchMock.mock.calls[0]?.[0] as string);
		expect(url.host).toBe("webmention.io");
		expect(url.searchParams.get("domain")).toBe("weisgarden.surge.sh");
		expect(url.searchParams.get("token")).toBe("secret");

		const cached = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
		expect(cached.lastFetched).toEqual(expect.any(String));
		expect(cached.children.map((m: WebmentionsChildren) => m["wm-id"])).toEqual([1, 2]);
	});

	it("only fetches once per build, sharing the result between urls", async () => {
		const { getWebmentionsForUrl } = await load("secret");
		fetchMock.mockResolvedValue({
			ok: true,
			json: async () => ({ type: "feed", name: "", children: [mention({ "wm-id": 1 })] }),
		});
		await getWebmentionsForUrl(target);
		await getWebmentionsForUrl("https://weisgarden.surge.sh/other/");
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it("merges fresh mentions into the cache, de-duplicated by wm-id", async () => {
		const first = await load("secret");
		fs.mkdirSync(path.dirname(first.cacheFile), { recursive: true });
		fs.writeFileSync(
			first.cacheFile,
			JSON.stringify({
				lastFetched: "2026-01-01T00:00:00.000Z",
				children: [mention({ "wm-id": 1, url: "old" }), mention({ "wm-id": 2 })],
			}),
		);
		fetchMock.mockResolvedValue({
			ok: true,
			json: async () => ({
				type: "feed",
				name: "",
				children: [mention({ "wm-id": 1, url: "new" }), mention({ "wm-id": 3 })],
			}),
		});

		const result = await first.getWebmentionsForUrl(target);

		expect(result.map((m) => m["wm-id"]).sort()).toEqual([1, 2, 3]);
		expect(result.find((m) => m["wm-id"] === 1)?.url).toBe("new");
	});

	it("only asks for mentions received since the last fetch", async () => {
		const { getWebmentionsForUrl, cacheFile } = await load("secret");
		fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
		fs.writeFileSync(
			cacheFile,
			JSON.stringify({ lastFetched: "2026-01-01T00:00:00.000Z", children: [] }),
		);
		fetchMock.mockResolvedValue({ ok: false });

		await getWebmentionsForUrl(target);

		const url = new URL(fetchMock.mock.calls[0]?.[0] as string);
		expect(url.searchParams.get("since")).toBe("2026-01-01T00:00:00.000Z");
	});

	it("falls back to the cache when the API request fails", async () => {
		const { getWebmentionsForUrl, cacheFile } = await load("secret");
		fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
		fs.writeFileSync(
			cacheFile,
			JSON.stringify({ lastFetched: null, children: [mention({ "wm-id": 9 })] }),
		);
		fetchMock.mockResolvedValue({ ok: false });

		expect((await getWebmentionsForUrl(target)).map((m) => m["wm-id"])).toEqual([9]);
	});
});
