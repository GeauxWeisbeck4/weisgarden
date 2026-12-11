import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { APIContext } from "astro";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePost } from "../../fixtures/entries";
import { setCollections } from "../../mocks/astro-content";

// Vite's raw-font plugin from astro.config.ts isn't part of the test build; load the fonts directly.
vi.mock("@/assets/roboto-mono-regular.ttf", async () => {
	const fs = await import("node:fs");
	return { default: fs.readFileSync("src/assets/roboto-mono-regular.ttf") };
});
vi.mock("@/assets/roboto-mono-700.ttf", async () => {
	const fs = await import("node:fs");
	return { default: fs.readFileSync("src/assets/roboto-mono-700.ttf") };
});

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

async function cacheFiles() {
	const { cacheDir } = await import("astro:config/server");
	const dir = path.join(fileURLToPath(cacheDir), "og-images");
	return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
}

beforeEach(async () => {
	const { cacheDir } = await import("astro:config/server");
	fs.rmSync(path.join(fileURLToPath(cacheDir), "og-images"), { recursive: true, force: true });
});

describe("og-image cache", () => {
	it("returns null on a miss and the stored buffer on a hit", async () => {
		const { readCache, writeToCache } = await import("@/pages/og-image/_cacheUtil");
		const date = new Date("2026-11-01T00:00:00Z");
		expect(readCache("Title", date)).toBeNull();

		writeToCache("Title", date, Buffer.from("png-bytes"));
		expect(readCache("Title", date)?.toString()).toBe("png-bytes");
	});

	it("keys entries by title and date", async () => {
		const { readCache, writeToCache } = await import("@/pages/og-image/_cacheUtil");
		const date = new Date("2026-11-01T00:00:00Z");
		readCache("Title", date); // creates the cache dir
		writeToCache("Title", date, Buffer.from("x"));

		expect(readCache("Other title", date)).toBeNull();
		expect(readCache("Title", new Date("2026-11-02T00:00:00Z"))).toBeNull();
		expect(await cacheFiles()).toEqual([expect.stringMatching(/^[0-9a-f]{16}\.png$/)]);
	});
});

describe("ogMarkup", () => {
	it("renders the title, date, site name and author", async () => {
		const { ogMarkup } = await import("@/pages/og-image/_ogMarkup");
		const text = JSON.stringify(ogMarkup("My Post", "Sunday, November 1, 2026"));
		for (const s of ["My Post", "Sunday, November 1, 2026", "WeisGarden", "Andrew Weisbeck"]) {
			expect(text).toContain(s);
		}
	});
});

describe("/og-image/[...slug].png", () => {
	it("generates paths for posts without a custom ogImage", async () => {
		setCollections({
			post: [
				makePost({ id: "a", title: "A", publishDate: new Date(2026, 0, 1) }),
				makePost({ id: "b", title: "B", ogImage: "/custom.png" }),
				makePost({
					id: "c",
					title: "C",
					publishDate: new Date(2026, 0, 1),
					updatedDate: new Date(2026, 1, 1),
				}),
			],
		});
		const { getStaticPaths } = await import("@/pages/og-image/[...slug].png");
		expect(await getStaticPaths()).toEqual([
			{ params: { slug: "a" }, props: { title: "A", pubDate: new Date(2026, 0, 1) } },
			{ params: { slug: "c" }, props: { title: "C", pubDate: new Date(2026, 1, 1) } },
		]);
	});

	it("renders a 1200x630 PNG and caches it", { timeout: 30_000 }, async () => {
		const { GET } = await import("@/pages/og-image/[...slug].png");
		const props = { title: "Testing the garden", pubDate: new Date(2026, 10, 1) };

		const res = await GET({ props } as unknown as APIContext);
		const png = Buffer.from(await res.arrayBuffer());

		expect(res.headers.get("Content-Type")).toBe("image/png");
		expect(res.headers.get("Cache-Control")).toContain("immutable");
		expect(png.subarray(0, 8)).toEqual(PNG_SIGNATURE);
		expect(png.readUInt32BE(16)).toBe(1200);
		expect(png.readUInt32BE(20)).toBe(630);
		expect(await cacheFiles()).toHaveLength(1);

		// a second request is served from the cache
		const again = Buffer.from(await (await GET({ props } as unknown as APIContext)).arrayBuffer());
		expect(again.equals(png)).toBe(true);
		expect(console.info).toHaveBeenCalledWith("Found cached OG image for: Testing the garden");
	});
});
