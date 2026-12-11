import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeJournal, makeNote, makePost } from "../../fixtures/entries";
import { setCollections } from "../../mocks/astro-content";

// journal.ts caches getJournalData() at module level, so each test gets a fresh module
let journal: typeof import("@/data/journal");
beforeEach(async () => {
	vi.resetModules();
	journal = await import("@/data/journal");
});

describe("url and key helpers", () => {
	it("builds journal and sprint urls/keys", () => {
		expect(journal.journalUrl("november-2026/day-1")).toBe("/journal/november-2026/day-1/");
		expect(journal.sprintKey(3)).toBe("sprint:3");
		expect(journal.sprintUrl(3)).toBe("/journal/sprint/3/");
	});
});

describe("dayKey", () => {
	it("formats a local calendar day with zero padding", () => {
		expect(journal.dayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
		expect(journal.dayKey(new Date(2026, 10, 30, 23, 59))).toBe("2026-11-30");
	});
});

describe("getAllJournalEntries", () => {
	const entries = [
		makeJournal({ id: "old", date: new Date(2026, 9, 1) }),
		makeJournal({ id: "draft", date: new Date(2026, 11, 1), draft: true }),
		makeJournal({ id: "new", date: new Date(2026, 10, 1) }),
	];

	it("returns entries newest first, drafts included outside production", async () => {
		setCollections({ journal: entries });
		expect((await journal.getAllJournalEntries()).map((e) => e.id)).toEqual([
			"draft",
			"new",
			"old",
		]);
	});

	it("drops drafts in production", async () => {
		vi.stubEnv("PROD", true);
		setCollections({ journal: entries });
		expect((await journal.getAllJournalEntries()).map((e) => e.id)).toEqual(["new", "old"]);
	});
});

describe("getJournalArchive", () => {
	it("counts entries by year and month", () => {
		const archive = journal.getJournalArchive([
			makeJournal({ id: "a", date: new Date(2026, 10, 1) }),
			makeJournal({ id: "b", date: new Date(2026, 10, 2) }),
			makeJournal({ id: "c", date: new Date(2026, 9, 2) }),
		]);
		expect(archive).toHaveLength(1);
		expect(archive[0]?.months.map((m) => [m.label, m.count])).toEqual([
			["November", 2],
			["October", 1],
		]);
	});
});

describe("getJournalSprints", () => {
	it("groups entries by sprint, newest sprint first, entries newest first", () => {
		const sprints = journal.getJournalSprints([
			makeJournal({ id: "s1-a", sprint: 1, date: new Date(2026, 7, 3) }),
			makeJournal({ id: "s2-a", sprint: 2, date: new Date(2026, 7, 20) }),
			makeJournal({ id: "s1-b", sprint: 1, date: new Date(2026, 7, 10) }),
			makeJournal({ id: "s2-b", sprint: 2, date: new Date(2026, 7, 25) }),
			makeJournal({ id: "s1-c", sprint: 1, date: new Date(2026, 7, 1) }),
		]);

		expect(sprints.map((s) => [s.sprint, s.key, s.url])).toEqual([
			[2, "sprint:2", "/journal/sprint/2/"],
			[1, "sprint:1", "/journal/sprint/1/"],
		]);
		expect(sprints[1]?.entries.map((e) => e.id)).toEqual(["s1-b", "s1-a", "s1-c"]);
		expect(sprints[1]?.start).toEqual(new Date(2026, 7, 1));
		expect(sprints[1]?.end).toEqual(new Date(2026, 7, 10));
	});

	it("sorts sprints numerically, not as strings", () => {
		const sprints = journal.getJournalSprints([
			makeJournal({ id: "a", sprint: 2 }),
			makeJournal({ id: "b", sprint: 10 }),
			makeJournal({ id: "c", sprint: 9 }),
		]);
		expect(sprints.map((s) => s.sprint)).toEqual([10, 9, 2]);
	});

	it("returns no sprints for no entries", () => {
		expect(journal.getJournalSprints([])).toEqual([]);
	});
});

describe("getJournalLinks", () => {
	const notes = [
		makeNote({ id: "same-day-early", publishDate: new Date(2026, 10, 1, 8) }),
		makeNote({ id: "same-day-late", publishDate: new Date(2026, 10, 1, 22) }),
		makeNote({ id: "other-day", publishDate: new Date(2026, 10, 2, 8) }),
		makeNote({ id: "listed", publishDate: new Date(2025, 0, 1) }),
	];
	const posts = [
		makePost({ id: "post-same-day", publishDate: new Date(2026, 10, 1, 12) }),
		makePost({ id: "post-other", publishDate: new Date(2026, 9, 1) }),
		makePost({ id: "post-listed", publishDate: new Date(2024, 0, 1) }),
	];

	it("links notes and posts published the same day, newest first", () => {
		const entry = makeJournal({ id: "day", date: new Date(2026, 10, 1) });
		const links = journal.getJournalLinks(entry, notes, posts);
		expect(links.notes.map((n) => n.id)).toEqual(["same-day-late", "same-day-early"]);
		expect(links.posts.map((p) => p.id)).toEqual(["post-same-day"]);
	});

	it("also links notes and posts listed in frontmatter", () => {
		const entry = makeJournal({
			id: "day",
			date: new Date(2026, 10, 1),
			notes: ["listed"],
			posts: ["post-listed"],
		});
		const links = journal.getJournalLinks(entry, notes, posts);
		expect(links.notes.map((n) => n.id)).toEqual(["same-day-late", "same-day-early", "listed"]);
		expect(links.posts.map((p) => p.id)).toEqual(["post-same-day", "post-listed"]);
	});

	it("returns empty lists when nothing matches", () => {
		const entry = makeJournal({ id: "quiet", date: new Date(2020, 0, 1) });
		expect(journal.getJournalLinks(entry, notes, posts)).toEqual({ notes: [], posts: [] });
	});
});

describe("getJournalData", () => {
	it("loads entries, notes and posts once and caches the result", async () => {
		setCollections({
			journal: [makeJournal({ id: "j" })],
			note: [makeNote({ id: "n" })],
			post: [makePost({ id: "p" })],
		});
		const first = await journal.getJournalData();
		expect(first.entries.map((e) => e.id)).toEqual(["j"]);
		expect(first.notes.map((n) => n.id)).toEqual(["n"]);
		expect(first.posts.map((p) => p.id)).toEqual(["p"]);

		setCollections({ journal: [] });
		expect(await journal.getJournalData()).toBe(first);
	});
});
