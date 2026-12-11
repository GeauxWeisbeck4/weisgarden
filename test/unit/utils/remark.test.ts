import { describe, expect, it } from "vitest";
import { h } from "@/utils/remark";

describe("h", () => {
	it("builds an mdast paragraph carrying the hast tag name and properties", () => {
		const child = { type: "text", value: "hi" };
		expect(h("aside", { class: "admonition", "data-x": "1" }, [child])).toEqual({
			type: "paragraph",
			children: [child],
			data: { hName: "aside", hProperties: { className: ["admonition"], dataX: "1" } },
		});
	});

	it("parses tag selectors like hastscript", () => {
		const node = h("div.card#main");
		expect(node.data).toEqual({
			hName: "div",
			hProperties: { className: ["card"], id: "main" },
		});
	});

	it("defaults to no attributes and no children", () => {
		expect(h("span")).toEqual({
			type: "paragraph",
			children: [],
			data: { hName: "span", hProperties: {} },
		});
	});
});
