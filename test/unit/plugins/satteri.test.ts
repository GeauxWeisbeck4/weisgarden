import type { HastPluginDefinition } from "satteri";
import { describe, expect, it } from "vitest";
import { satteriAdmonitionsPlugin } from "@/plugins/admonitions";
import {
	satteriAutolinkHeadingsPlugin,
	satteriEmojiPlugin,
	satteriExternalLinksPlugin,
	satteriFootnoteLabelPlugin,
	satteriReadingTimePlugin,
	satteriUnwrapImagesPlugin,
} from "@/plugins/satteri";
import { render } from "../../helpers/markdown";

describe("satteriAutolinkHeadingsPlugin", () => {
	const headingIds = {
		name: "test-heading-ids",
		element: {
			filter: ["h2"],
			visit(
				node: { properties?: Record<string, unknown> },
				ctx: { setProperty: (node: object, key: string, value: unknown) => void },
			) {
				ctx.setProperty(node, "id", "my-heading");
			},
		},
	} as unknown as HastPluginDefinition;

	it("wraps the content of headings that have an id in a self link", () => {
		const { html } = render("## My Heading", {
			hastPlugins: [headingIds, satteriAutolinkHeadingsPlugin()],
		});
		expect(html).toContain(
			'<h2 id="my-heading"><a href="#my-heading" class="not-prose">My Heading</a></h2>',
		);
	});

	it("leaves headings without an id alone", () => {
		const { html } = render("### Plain", { hastPlugins: [satteriAutolinkHeadingsPlugin()] });
		expect(html).toContain("<h3>Plain</h3>");
	});
});

const readingTime = (data: unknown) =>
	(data as { astro: { frontmatter: { readingTime?: string } } }).astro.frontmatter.readingTime;

describe("satteriReadingTimePlugin", () => {
	it("stores the reading time on the astro frontmatter", () => {
		const words = "word ".repeat(450);
		const { data } = render(`# Title\n\n${words}\n\nMore *text*.`, {
			mdastPlugins: [satteriReadingTimePlugin()],
		});
		expect(readingTime(data)).toBe("3 min read");
	});

	it("reports at least a minute for short documents", () => {
		const { data } = render("Short.", { mdastPlugins: [satteriReadingTimePlugin()] });
		expect(readingTime(data)).toBe("1 min read");
	});

	it("does not set a reading time for documents without text", () => {
		const { data } = render("---", { mdastPlugins: [satteriReadingTimePlugin()] });
		expect(readingTime(data)).toBeUndefined();
	});
});

describe("satteriEmojiPlugin", () => {
	// admonitions runs first in astro.config.ts and restores text like `10:30` that parses as a directive
	const md = (s: string) =>
		render(s, { mdastPlugins: [satteriAdmonitionsPlugin(), satteriEmojiPlugin()] }).html;

	it("turns shortcodes into emoji", () => {
		expect(md("Nice :wink: and :rocket:!")).toContain("Nice 😉 and 🚀!");
	});

	it("leaves unknown shortcodes and plain colons alone", () => {
		expect(md("Time 10:30 and :not_an_emoji_xyz:")).toContain("Time 10:30 and :not_an_emoji_xyz:");
	});

	it("does not touch code", () => {
		const html = md("`:wink:`\n\n```\n:rocket:\n```");
		expect(html).toContain("<code>:wink:</code>");
		expect(html).toContain(":rocket:");
		expect(html).not.toContain("😉");
	});
});

describe("satteriUnwrapImagesPlugin", () => {
	const md = (s: string) => render(s, { mdastPlugins: [satteriUnwrapImagesPlugin()] }).html;

	it("removes the paragraph around a lone image", () => {
		const html = md("![alt text](/img.png)");
		expect(html).toContain('<img src="/img.png" alt="alt text"');
		expect(html).not.toContain("<p>");
	});

	it("keeps the paragraph when the image has siblings", () => {
		expect(md("Look: ![alt](/img.png)")).toMatch(/<p>Look: <img/);
	});
});

describe("satteriFootnoteLabelPlugin", () => {
	it("clears the class on the footnote heading", () => {
		const { html } = render("Text[^1]\n\n[^1]: The note.", {
			hastPlugins: [satteriFootnoteLabelPlugin()],
		});
		expect(html).toMatch(/<h2 (?=[^>]*id="footnote-label")(?=[^>]*class="")[^>]*>Footnotes<\/h2>/);
	});
});

describe("satteriExternalLinksPlugin", () => {
	const md = (s: string) => render(s, { hastPlugins: [satteriExternalLinksPlugin()] }).html;

	it("opens http(s) links in a new tab without a referrer", () => {
		const html = md("[ext](https://example.com) [plain](http://example.com)");
		expect(html.match(/target="_blank"/g)).toHaveLength(2);
		expect(html.match(/rel="noreferrer noopener"/g)).toHaveLength(2);
	});

	it.each([["/notes/foo/"], ["#heading"], ["mailto:me@example.com"], ["relative/path"]])(
		"leaves %s alone",
		(href) => {
			const html = md(`[link](${href})`);
			expect(html).not.toContain("target=");
			expect(html).not.toContain("rel=");
		},
	);
});
