import { describe, expect, it } from "vitest";
import {
	createWikiResolver,
	gardenKey,
	gardenUrl,
	githubSlug,
	parseWikiLinks,
	stripCode,
	type WikiRef,
} from "@/utils/wikiLinks";

describe("gardenKey / gardenUrl", () => {
	it("builds a collection-unique key", () => {
		expect(gardenKey({ kind: "note", id: "seedlings/foo" })).toBe("note:seedlings/foo");
		expect(gardenKey({ kind: "journal", id: "2026-11-01" })).toBe("journal:2026-11-01");
	});

	it("maps each kind to its URL prefix with a trailing slash", () => {
		expect(gardenUrl({ kind: "note", id: "a/b" })).toBe("/notes/a/b/");
		expect(gardenUrl({ kind: "post", id: "hello" })).toBe("/posts/hello/");
		expect(gardenUrl({ kind: "journal", id: "day" })).toBe("/journal/day/");
	});
});

describe("githubSlug", () => {
	it.each([
		["My Note", "my-note"],
		["Hello, World!", "hello-world"],
		["already-slugged", "already-slugged"],
		["snake_case stays", "snake_case-stays"],
		["Ünïcode Lëtters", "ünïcode-lëtters"],
		["  two  spaces", "--two--spaces"],
		["C++ & Rust", "c--rust"],
	])("%j -> %j", (input, expected) => {
		expect(githubSlug(input)).toBe(expected);
	});
});

describe("parseWikiLinks", () => {
	it("returns nothing for text without links", () => {
		expect(parseWikiLinks("no links [here](/x) or [single]")).toEqual([]);
	});

	it("parses target, heading and label", () => {
		expect(parseWikiLinks("see [[Target Note#Some Heading|the label]] now")).toEqual([
			{
				raw: "[[Target Note#Some Heading|the label]]",
				target: "Target Note",
				heading: "Some Heading",
				label: "the label",
			},
		]);
	});

	it("leaves heading and label undefined when absent and trims whitespace", () => {
		expect(parseWikiLinks("[[ spaced ]]")).toEqual([
			{ raw: "[[ spaced ]]", target: "spaced", heading: undefined, label: undefined },
		]);
	});

	it("finds several links in one string, in order", () => {
		const links = parseWikiLinks("[[a]] and [[posts/b|B]] and [[c#h]]");
		expect(links.map((l) => l.target)).toEqual(["a", "posts/b", "c"]);
		expect(links[1]?.label).toBe("B");
		expect(links[2]?.heading).toBe("h");
	});

	it("does not match across newlines or nested brackets", () => {
		expect(parseWikiLinks("[[broken\nlink]]")).toEqual([]);
		expect(parseWikiLinks("[[a[b]]")).toEqual([]);
	});

	it("is safe to call repeatedly with the global regex", () => {
		expect(parseWikiLinks("[[x]]")).toHaveLength(1);
		expect(parseWikiLinks("[[x]]")).toHaveLength(1);
	});
});

describe("createWikiResolver", () => {
	const refs: WikiRef[] = [
		{ kind: "post", id: "shared", title: "Post Shared" },
		{ kind: "note", id: "seedlings/shared", title: "Note Shared" },
		{ kind: "journal", id: "2026-11-01", title: "Sunday Journal" },
		{ kind: "note", id: "welcome", title: "Welcome to the Garden" },
		{ kind: "post", id: "projects/my-app", title: "My App Launch" },
		{ kind: "note", id: "title-collision", title: "welcome" },
	];
	const resolve = createWikiResolver(refs);

	it("resolves by exact id, case-insensitively", () => {
		expect(resolve("seedlings/shared")?.title).toBe("Note Shared");
		expect(resolve("PROJECTS/MY-APP")?.id).toBe("projects/my-app");
	});

	it("resolves by title", () => {
		expect(resolve("Welcome to the Garden")?.id).toBe("welcome");
		expect(resolve("my app launch")?.id).toBe("projects/my-app");
	});

	it("resolves by file name (last id segment)", () => {
		expect(resolve("my-app")?.id).toBe("projects/my-app");
	});

	it("resolves a title-like target via its slug", () => {
		expect(resolve("My App")?.id).toBe("projects/my-app");
	});

	it("ignores a trailing .md / .mdx extension", () => {
		expect(resolve("welcome.md")?.id).toBe("welcome");
		expect(resolve("my-app.mdx")?.id).toBe("projects/my-app");
	});

	it("prefers an exact id over another entry's title", () => {
		// "welcome" is note:welcome's id and note:title-collision's title
		expect(resolve("welcome")?.id).toBe("welcome");
	});

	it("prefers notes, then posts, then journal for an un-prefixed target", () => {
		// "shared" is post:shared's id and the file name of note:seedlings/shared;
		// exact id wins over file name, regardless of kind
		expect(resolve("shared")).toMatchObject({ kind: "post", id: "shared" });

		const tie = createWikiResolver([
			{ kind: "journal", id: "same", title: "J" },
			{ kind: "post", id: "same", title: "P" },
			{ kind: "note", id: "same", title: "N" },
		]);
		expect(tie("same")?.kind).toBe("note");
	});

	it.each([
		["posts/shared", "post"],
		["post:shared", "post"],
		["notes/shared", "note"],
		["note: shared", "note"],
		["journal/2026-11-01", "journal"],
		["Journal/Sunday Journal", "journal"],
	])("honours the %j prefix", (target, kind) => {
		expect(resolve(target)?.kind).toBe(kind);
	});

	it("only looks inside the prefixed collection", () => {
		expect(resolve("journal/welcome")).toBeUndefined();
		expect(resolve("posts/Welcome to the Garden")).toBeUndefined();
	});

	it("returns undefined for unknown or empty targets", () => {
		expect(resolve("does-not-exist")).toBeUndefined();
		expect(resolve("")).toBeUndefined();
		expect(createWikiResolver([])("anything")).toBeUndefined();
	});

	it("does not reorder the refs passed in", () => {
		const input = [...refs];
		createWikiResolver(input);
		expect(input).toEqual(refs);
	});
});

describe("stripCode", () => {
	it("removes fenced code blocks with backticks and tildes", () => {
		const md = "before\n```ts\n[[in-code]]\n```\nmiddle\n~~~\n[[also]]\n~~~\nafter";
		const out = stripCode(md);
		expect(out).not.toContain("[[");
		expect(out).toContain("before");
		expect(out).toContain("middle");
		expect(out).toContain("after");
	});

	it("removes inline code spans", () => {
		expect(stripCode("use `[[link]]` syntax, see [[real]]")).toBe("use  syntax, see [[real]]");
	});

	it("leaves text without code untouched", () => {
		expect(stripCode("plain [[link]] text")).toBe("plain [[link]] text");
	});
});
