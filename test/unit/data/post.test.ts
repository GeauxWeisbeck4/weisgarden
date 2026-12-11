import { describe, expect, it, vi } from "vitest";
import {
	getAllPosts,
	getAllTags,
	getPostArchive,
	getTagMeta,
	getUniqueTags,
	getUniqueTagsWithCount,
	groupPostsByYear,
} from "@/data/post";
import { makePost } from "../../fixtures/entries";
import { setCollections } from "../../mocks/astro-content";

const posts = [
	makePost({ id: "a", tags: ["astro", "web"], publishDate: new Date(2026, 10, 1) }),
	makePost({ id: "b", tags: ["web"], publishDate: new Date(2026, 2, 1) }),
	makePost({ id: "c", tags: ["web", "rust", "astro"], publishDate: new Date(2025, 5, 1) }),
	makePost({ id: "d", tags: [], publishDate: new Date(2024, 0, 1) }),
];

describe("getAllPosts", () => {
	const all = [makePost({ id: "live" }), makePost({ id: "wip", draft: true })];

	it("includes drafts outside production", async () => {
		setCollections({ post: all });
		expect((await getAllPosts()).map((p) => p.id)).toEqual(["live", "wip"]);
	});

	it("excludes drafts in production", async () => {
		vi.stubEnv("PROD", true);
		setCollections({ post: all });
		expect((await getAllPosts()).map((p) => p.id)).toEqual(["live"]);
	});
});

describe("getTagMeta", () => {
	it("returns the tag entry with a matching id", async () => {
		setCollections({
			tag: [
				{ id: "journal", data: { title: "Journal" } },
				{ id: "test", data: {} },
			],
		});
		expect((await getTagMeta("journal"))?.data.title).toBe("Journal");
	});

	it("returns undefined for tags without metadata", async () => {
		setCollections({ tag: [] });
		expect(await getTagMeta("missing")).toBeUndefined();
	});
});

describe("groupPostsByYear", () => {
	it("groups posts under their publish year", () => {
		const groups = groupPostsByYear(posts);
		expect(Object.keys(groups).sort()).toEqual(["2024", "2025", "2026"]);
		expect(groups["2026"]?.map((p) => p.id)).toEqual(["a", "b"]);
	});
});

describe("tags", () => {
	it("getAllTags includes duplicates", () => {
		expect(getAllTags(posts)).toEqual(["astro", "web", "web", "web", "rust", "astro"]);
	});

	it("getUniqueTags de-duplicates, keeping first-seen order", () => {
		expect(getUniqueTags(posts)).toEqual(["astro", "web", "rust"]);
	});

	it("getUniqueTagsWithCount counts tags, most used first", () => {
		expect(getUniqueTagsWithCount(posts)).toEqual([
			["web", 3],
			["astro", 2],
			["rust", 1],
		]);
	});

	it("handles posts without tags", () => {
		expect(getUniqueTagsWithCount([makePost({ id: "x" })])).toEqual([]);
	});
});

describe("getPostArchive", () => {
	it("builds a year/month archive from publish dates", () => {
		const archive = getPostArchive(posts);
		expect(archive.map((y) => [y.year, y.count])).toEqual([
			[2026, 2],
			[2025, 1],
			[2024, 1],
		]);
		expect(archive[0]?.months.map((m) => m.slug)).toEqual(["11", "03"]);
	});
});
