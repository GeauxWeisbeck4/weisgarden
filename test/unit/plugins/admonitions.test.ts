import { describe, expect, it } from "vitest";
import { satteriAdmonitionsPlugin } from "@/plugins/admonitions";
import { render } from "../../helpers/markdown";

const md = (source: string) => render(source, { mdastPlugins: [satteriAdmonitionsPlugin()] }).html;

describe("satteriAdmonitionsPlugin", () => {
	it.each(["tip", "note", "important", "caution", "warning"])(
		"renders a :::%s block as an aside",
		(type) => {
			const html = md(`:::${type}\nBody text\n:::`);
			expect(html).toContain(
				`<aside aria-label="${type}" class="admonition" data-admonition-type="${type}">`,
			);
			expect(html).toContain(`<p class="admonition-title" aria-hidden="true">${type}</p>`);
			expect(html).toMatch(/<div class="admonition-content">\s*<p>Body text<\/p>\s*<\/div>/);
		},
	);

	it("uses a custom [label] as the title, keeping its formatting", () => {
		const html = md(":::tip[A *custom* title]\nBody\n:::");
		expect(html).toContain('aria-label="A custom title"');
		expect(html).toContain("<em>custom</em>");
		// the label paragraph is moved into the title, not repeated in the body
		expect(html.match(/custom/g)).toHaveLength(2);
	});

	it("keeps the content of unknown container directives, without styling", () => {
		const html = md(":::spoiler\nHidden text\n:::");
		expect(html).not.toContain("<aside");
		expect(html).toContain("Hidden text");
	});

	it("restores unhandled text directives as plain text", () => {
		expect(md("Time is 10:30 now")).toContain("Time is 10:30 now");
		expect(md("call :foo[bar] here")).toContain(":foo[bar]");
	});

	it("restores unhandled leaf directives as a paragraph", () => {
		expect(md("::video{src=x}")).toMatch(/<p>::video\{src="?x"?\}<\/p>/);
	});
});
