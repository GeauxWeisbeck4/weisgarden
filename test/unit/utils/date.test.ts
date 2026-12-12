import { describe, expect, it } from "vitest";
import { collectionDateSort, getFormattedDate } from "@/utils/date";
import { makeNote, makePost } from "../../fixtures/entries";

describe("getFormattedDate", () => {
	it("returns 'Invalid Date' for undefined", () => {
		expect(getFormattedDate(undefined)).toBe("Invalid Date");
	});

	it("uses the site's default date format", () => {
		expect(getFormattedDate(new Date(2026, 10, 1))).toBe("Nov 1, 2026");
	});

	it("lets callers override individual options", () => {
		expect(getFormattedDate(new Date(2026, 10, 1), { month: "long" })).toBe("November 1, 2026");
		expect(getFormattedDate(new Date(2026, 10, 1), { month: "long", weekday: "long" })).toBe(
			"Sunday, November 1, 2026",
		);
	});
});

describe("collectionDateSort", () => {
	it("sorts entries newest first", () => {
		const older = makePost({ id: "older", publishDate: new Date(2024, 0, 1) });
		const newer = makeNote({ id: "newer", publishDate: new Date(2026, 0, 1) });
		const middle = makePost({ id: "middle", publishDate: new Date(2025, 0, 1) });

		expect([older, newer, middle].sort(collectionDateSort).map((e) => e.id)).toEqual([
			"newer",
			"middle",
			"older",
		]);
	});

	it("returns 0 for entries published at the same time", () => {
		const d = new Date(2026, 0, 1);
		expect(
			collectionDateSort(
				makePost({ id: "a", publishDate: d }),
				makePost({ id: "b", publishDate: d }),
			),
		).toBe(0);
	});
});
