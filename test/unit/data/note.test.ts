import { describe, expect, it } from "vitest";
import {
	DEFAULT_NOTE_CATEGORY,
	getAllNotes,
	getNoteCategory,
	groupNotesByCategory,
	slugifyCategory,
} from "@/data/note";
import { makeNote } from "../../fixtures/entries";
import { setCollections } from "../../mocks/astro-content";

describe("slugifyCategory", () => {
	it.each([
		["Web Development", "web-development"],
		["  Book Notes  ", "book-notes"],
		["C++ & Rust!", "c-rust"],
		["--edge--", "edge"],
		["ADR", "adr"],
	])("%j -> %j", (input, expected) => {
		expect(slugifyCategory(input)).toBe(expected);
	});
});

describe("getNoteCategory", () => {
	it("prefers the category frontmatter field", () => {
		expect(getNoteCategory(makeNote({ id: "seedlings/foo", category: "Custom" }))).toBe("Custom");
	});

	it("falls back to the title-cased top-level folder", () => {
		expect(getNoteCategory(makeNote({ id: "seedlings/foo" }))).toBe("Seedlings");
		expect(getNoteCategory(makeNote({ id: "web-development/react/hooks" }))).toBe(
			"Web Development",
		);
		expect(getNoteCategory(makeNote({ id: "book_notes/x" }))).toBe("Book Notes");
	});

	it("uses the default category for notes at the root", () => {
		expect(getNoteCategory(makeNote({ id: "welcome" }))).toBe(DEFAULT_NOTE_CATEGORY);
	});
});

describe("getAllNotes", () => {
	it("returns every note, newest first", async () => {
		setCollections({
			note: [
				makeNote({ id: "old", publishDate: new Date(2024, 0, 1) }),
				makeNote({ id: "new", publishDate: new Date(2026, 0, 1) }),
				makeNote({ id: "mid", publishDate: new Date(2025, 0, 1) }),
			],
		});
		expect((await getAllNotes()).map((n) => n.id)).toEqual(["new", "mid", "old"]);
	});
});

describe("groupNotesByCategory", () => {
	it("groups notes into alphabetically sorted categories, notes newest first", () => {
		const groups = groupNotesByCategory([
			makeNote({ id: "welcome", publishDate: new Date(2026, 0, 1) }),
			makeNote({ id: "seedlings/a", publishDate: new Date(2025, 0, 1) }),
			makeNote({ id: "seedlings/b", publishDate: new Date(2026, 5, 1) }),
			makeNote({ id: "adr/one", publishDate: new Date(2026, 0, 1) }),
		]);

		expect(groups.map((g) => [g.name, g.slug, g.notes.map((n) => n.id)])).toEqual([
			["Adr", "adr", ["adr/one"]],
			["General", "general", ["welcome"]],
			["Seedlings", "seedlings", ["seedlings/b", "seedlings/a"]],
		]);
	});

	it("merges categories whose names slugify the same", () => {
		const groups = groupNotesByCategory([
			makeNote({ id: "a", category: "Web Dev", publishDate: new Date(2026, 0, 2) }),
			makeNote({ id: "b", category: "web-dev", publishDate: new Date(2026, 0, 1) }),
		]);
		expect(groups).toHaveLength(1);
		expect(groups[0]?.name).toBe("Web Dev");
		expect(groups[0]?.notes.map((n) => n.id)).toEqual(["a", "b"]);
	});

	it("does not reorder the array passed in", () => {
		const notes = [
			makeNote({ id: "old", publishDate: new Date(2024, 0, 1) }),
			makeNote({ id: "new", publishDate: new Date(2026, 0, 1) }),
		];
		groupNotesByCategory(notes);
		expect(notes.map((n) => n.id)).toEqual(["old", "new"]);
	});

	it("returns no categories for no notes", () => {
		expect(groupNotesByCategory([])).toEqual([]);
	});
});
