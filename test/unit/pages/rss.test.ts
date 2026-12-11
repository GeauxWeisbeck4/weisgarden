import { describe, expect, it, vi } from "vitest";
import { makeNote, makePost } from "../../fixtures/entries";
import { setCollections } from "../../mocks/astro-content";

describe("GET /rss.xml", () => {
	it("lists published posts with absolute links", async () => {
		vi.stubEnv("PROD", true);
		setCollections({
			post: [
				makePost({ id: "hello", title: "Hello & Welcome", description: "First post" }),
				makePost({ id: "wip", title: "Work in progress", draft: true }),
			],
		});
		const { GET } = await import("@/pages/rss.xml");
		const res = await GET();
		const xml = await res.text();

		expect(res.headers.get("Content-Type")).toContain("xml");
		expect(xml).toContain("<title>WeisGarden</title>");
		expect(xml).toContain("<title>Hello &amp; Welcome</title>");
		expect(xml).toContain("<description>First post</description>");
		expect(xml).toContain("<link>https://weisgarden.surge.sh/posts/hello/</link>");
		expect(xml).not.toContain("Work in progress");
	});
});

describe("GET /notes/rss.xml", () => {
	it("lists every note", async () => {
		setCollections({
			note: [
				makeNote({
					id: "seedlings/idea",
					title: "An Idea",
					publishDate: new Date("2026-11-01T10:00:00Z"),
				}),
			],
		});
		const { GET } = await import("@/pages/notes/rss.xml");
		const xml = await (await GET()).text();

		expect(xml).toContain("<title>An Idea</title>");
		expect(xml).toContain("<link>https://weisgarden.surge.sh/notes/seedlings/idea/</link>");
		expect(xml).toContain("<pubDate>Sun, 01 Nov 2026 10:00:00 GMT</pubDate>");
	});
});
