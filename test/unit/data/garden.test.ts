import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GardenEntry, GardenLink } from "@/data/garden";
import { makeJournal, makeNote, makePost } from "../../fixtures/entries";
import { setCollections } from "../../mocks/astro-content";

// getGardenEntries() caches at module level, so each test gets a fresh module
let garden: typeof import("@/data/garden");
beforeEach(async () => {
	vi.resetModules();
	garden = await import("@/data/garden");
});

function seed() {
	setCollections({
		note: [
			makeNote({
				id: "welcome",
				title: "Welcome",
				publishDate: new Date(2026, 10, 1, 9),
				body: "Start with [[My First Post]] and [[seedlings/idea|an idea]].",
				tags: ["meta"],
				status: ["evergreen"],
				description: "Hello",
			}),
			makeNote({
				id: "seedlings/idea",
				title: "An Idea",
				publishDate: new Date(2026, 9, 1),
				body: "Back to [[welcome]]. Code: `[[not-a-link]]`\n```\n[[also-not]]\n```",
				category: "Ideas",
			}),
		],
		post: [
			makePost({
				id: "my-first-post",
				title: "My First Post",
				publishDate: new Date(2026, 8, 1),
				updatedDate: new Date(2026, 10, 2),
				body: "Links to [[welcome]] twice: [[Welcome]] and [[missing-thing]] and itself [[my-first-post]].",
				tags: ["meta", "astro"],
				filePath: "src/content/posts/my-first-post.md",
			}),
			makePost({
				id: "projects/app",
				title: "App",
				publishDate: new Date(2026, 10, 1, 15),
				filePath: "/abs/path/src/content/posts/projects/app.md",
			}),
		],
		journal: [
			makeJournal({
				id: "november-2026/day-1",
				title: "Day 1",
				date: new Date(2026, 10, 1),
				sprint: 4,
				body: "Wrote [[An Idea]].",
				tags: ["journal"],
			}),
		],
	});
}

describe("getGardenEntries", () => {
	it("combines notes, posts and journal entries, newest first", async () => {
		seed();
		const entries = await garden.getGardenEntries();
		expect(entries.map((e) => e.key)).toEqual([
			"post:my-first-post", // updated 2026-11-02
			"post:projects/app",
			"note:welcome",
			"journal:november-2026/day-1",
			"note:seedlings/idea",
		]);
	});

	it("maps each kind to a uniform shape", async () => {
		seed();
		const byKey = new Map((await garden.getGardenEntries()).map((e) => [e.key, e]));

		expect(byKey.get("note:welcome")).toMatchObject({
			kind: "note",
			id: "welcome",
			title: "Welcome",
			url: "/notes/welcome/",
			description: "Hello",
			tags: ["meta"],
			status: ["evergreen"],
			section: {
				key: "section:note:general",
				name: "General",
				kind: "note",
				url: "/notes/category/general/",
			},
		});
		expect(byKey.get("note:seedlings/idea")?.section.name).toBe("Ideas");

		const post = byKey.get("post:my-first-post");
		expect(post?.date).toEqual(new Date(2026, 10, 2));
		expect(post?.section).toEqual({
			key: "section:post:blog",
			name: garden.DEFAULT_POST_SECTION,
			kind: "post",
			url: "/posts/",
		});
		expect(byKey.get("post:projects/app")?.section.name).toBe("Projects");

		expect(byKey.get("journal:november-2026/day-1")).toMatchObject({
			url: "/journal/november-2026/day-1/",
			section: garden.JOURNAL_SECTION,
			sprint: 4,
			status: [],
		});
	});

	it("caches the entries for the rest of the build", async () => {
		seed();
		const first = await garden.getGardenEntries();
		setCollections({ note: [], post: [], journal: [] });
		expect(await garden.getGardenEntries()).toBe(first);
	});
});

describe("getGardenLinks", () => {
	let entries: GardenEntry[];
	let links: GardenLink[];
	beforeEach(async () => {
		seed();
		entries = await garden.getGardenEntries();
		links = garden.getGardenLinks(entries);
	});

	const has = (source: string, target: string) =>
		links.some((l) => l.source === source && l.target === target);

	it("creates links from resolved wiki-links", () => {
		expect(has("note:welcome", "post:my-first-post")).toBe(true);
		expect(has("note:welcome", "note:seedlings/idea")).toBe(true);
		expect(has("note:seedlings/idea", "note:welcome")).toBe(true);
		expect(has("journal:november-2026/day-1", "note:seedlings/idea")).toBe(true);
	});

	it("links journal entries to notes and posts from the same day", () => {
		expect(has("journal:november-2026/day-1", "note:welcome")).toBe(true);
		expect(has("journal:november-2026/day-1", "post:projects/app")).toBe(true);
	});

	it("de-duplicates, skips self links, unresolved targets and links inside code", () => {
		expect(links.filter((l) => l.source === "post:my-first-post")).toEqual([
			{ source: "post:my-first-post", target: "note:welcome" },
		]);
		expect(links.filter((l) => l.source === "note:seedlings/idea")).toHaveLength(1);
		const pairs = links.map((l) => `${l.source}>${l.target}`);
		expect(new Set(pairs).size).toBe(pairs.length);
	});

	it("only links to entries that exist in the garden", () => {
		const keys = new Set(entries.map((e) => e.key));
		for (const l of links) {
			expect(keys.has(l.source)).toBe(true);
			expect(keys.has(l.target)).toBe(true);
		}
	});
});

describe("getConnections", () => {
	it("returns outgoing and incoming entries, newest first", async () => {
		seed();
		const entries = await garden.getGardenEntries();
		const links = garden.getGardenLinks(entries);
		const { outgoing, incoming } = garden.getConnections("note:welcome", entries, links);

		expect(outgoing.map((e) => e.key)).toEqual(["post:my-first-post", "note:seedlings/idea"]);
		expect(incoming.map((e) => e.key)).toEqual([
			"post:my-first-post",
			"journal:november-2026/day-1",
			"note:seedlings/idea",
		]);
	});

	it("ignores links to unknown keys", async () => {
		seed();
		const entries = await garden.getGardenEntries();
		const result = garden.getConnections("note:welcome", entries, [
			{ source: "note:welcome", target: "note:ghost" },
		]);
		expect(result).toEqual({ outgoing: [], incoming: [] });
	});
});

describe("getExcerpt", () => {
	it("strips markdown down to plain text", () => {
		const body = [
			"import Foo from './Foo.astro'",
			"# Heading",
			"Some **bold** and _italic_ text with a [link](https://x.com).",
			"![alt](img.png)",
			"See [[target-note]] and [[other|Custom Label]] and [[x#heading]].",
			":::tip",
			"- list item",
			"1. numbered",
			"> quoted",
			"<div>html</div>",
			"```js",
			"const code = true;",
			"```",
		].join("\n");

		expect(garden.getExcerpt(body)).toBe(
			"Some bold and italic text with a link. See target-note and Custom Label and x. list item numbered quoted html",
		);
	});

	it("truncates long text on a word boundary with an ellipsis", () => {
		const body = "word ".repeat(100);
		const excerpt = garden.getExcerpt(body, 22);
		expect(excerpt).toBe("word word word word…");
		expect(excerpt.length).toBeLessThanOrEqual(23);
	});

	it("leaves short text as-is", () => {
		expect(garden.getExcerpt("Just a line.")).toBe("Just a line.");
		expect(garden.getExcerpt("")).toBe("");
	});

	it("does not reintroduce script-like HTML in excerpts", () => {
		expect(garden.getExcerpt("<scr<script>ipt>alert(123)</script>")).not.toContain("<script");
	});
});
