import { describe, expect, it } from "vitest";
import { buildDateArchive, monthSlug } from "@/utils/archive";

describe("monthSlug", () => {
	it("zero-pads single digit months", () => {
		expect(monthSlug(1)).toBe("01");
		expect(monthSlug(9)).toBe("09");
	});

	it("leaves two digit months alone", () => {
		expect(monthSlug(10)).toBe("10");
		expect(monthSlug(12)).toBe("12");
	});
});

describe("buildDateArchive", () => {
	it("returns an empty archive for no dates", () => {
		expect(buildDateArchive([])).toEqual([]);
	});

	it("groups by year and month, newest first, with counts", () => {
		const archive = buildDateArchive([
			new Date(2025, 2, 4),
			new Date(2026, 0, 1),
			new Date(2026, 10, 3),
			new Date(2026, 10, 20),
			new Date(2025, 11, 31),
		]);

		expect(archive).toEqual([
			{
				year: 2026,
				count: 3,
				months: [
					{ month: 11, slug: "11", label: "November", count: 2 },
					{ month: 1, slug: "01", label: "January", count: 1 },
				],
			},
			{
				year: 2025,
				count: 2,
				months: [
					{ month: 12, slug: "12", label: "December", count: 1 },
					{ month: 3, slug: "03", label: "March", count: 1 },
				],
			},
		]);
	});

	it("year count is the sum of its month counts", () => {
		const dates = Array.from({ length: 12 }, (_, i) => new Date(2024, i % 4, 1 + i));
		const [year] = buildDateArchive(dates);
		expect(year?.count).toBe(12);
		expect(year?.months.reduce((n, m) => n + m.count, 0)).toBe(12);
	});

	it("groups by local date, so late-evening entries stay in their own month", () => {
		const archive = buildDateArchive([new Date(2026, 0, 31, 23, 59)]);
		expect(archive[0]?.months[0]?.month).toBe(1);
	});
});
