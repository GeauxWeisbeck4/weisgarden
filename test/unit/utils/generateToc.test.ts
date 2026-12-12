import type { MarkdownHeading } from "astro";
import { describe, expect, it } from "vitest";
import { generateToc } from "@/utils/generateToc";

const h = (depth: number, text: string): MarkdownHeading => ({
	depth,
	text,
	slug: text.toLowerCase(),
});

describe("generateToc", () => {
	it("returns an empty list when there are no headings", () => {
		expect(generateToc([])).toEqual([]);
	});

	it("drops h1, h5 and h6 by default", () => {
		const toc = generateToc([h(1, "Title"), h(2, "A"), h(5, "Deep"), h(6, "Deeper")]);
		expect(toc.map((t) => t.text)).toEqual(["A"]);
		expect(toc[0]?.children).toEqual([]);
	});

	it("nests deeper headings under the previous shallower one", () => {
		const toc = generateToc([h(2, "A"), h(3, "A.1"), h(4, "A.1.a"), h(3, "A.2"), h(2, "B")]);
		expect(toc).toEqual([
			{
				...h(2, "A"),
				children: [
					{ ...h(3, "A.1"), children: [{ ...h(4, "A.1.a"), children: [] }] },
					{ ...h(3, "A.2"), children: [] },
				],
			},
			{ ...h(2, "B"), children: [] },
		]);
	});

	it("keeps a heading that skips a level at the top when nothing precedes it", () => {
		const toc = generateToc([h(3, "Orphan"), h(2, "A")]);
		expect(toc.map((t) => t.text)).toEqual(["Orphan", "A"]);
	});

	it("respects custom min/max heading levels", () => {
		const headings = [h(1, "Title"), h(2, "A"), h(3, "A.1"), h(4, "A.1.a")];
		expect(generateToc(headings, { minHeadingLevel: 1, maxHeadingLevel: 2 })).toEqual([
			{ ...h(1, "Title"), children: [{ ...h(2, "A"), children: [] }] },
		]);
	});

	it("does not mutate the input headings", () => {
		const headings = [h(2, "A"), h(3, "B")];
		const copy = structuredClone(headings);
		generateToc(headings);
		expect(headings).toEqual(copy);
	});
});
