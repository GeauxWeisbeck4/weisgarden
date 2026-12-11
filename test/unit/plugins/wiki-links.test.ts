import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "../../helpers/markdown";

// The plugin indexes src/content/** relative to the working directory, so point it at a fixture tree.
const root = fs.mkdtempSync(path.join(os.tmpdir(), "weisgarden-wiki-"));
const write = (rel: string, frontmatter: string, body = "") => {
	const file = path.join(root, "src/content", rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, `---\n${frontmatter}\n---\n${body}`);
};

write("notes/welcome.md", 'title: "Welcome to the Garden"');
write("notes/seedlings/My Idea.md", "title: An Idea");
write("notes/guides/index.md", "title: Guides");
write("posts/hello-world.md", "title: 'Hello World'\ndraft: false");
write("posts/secret.md", "title: Secret Post\ndraft: true");
write("posts/renamed.md", "title: Renamed\nslug: custom-slug");
write("journal/2026-11-01.mdx", "title: Day One\ndraft: true");
fs.writeFileSync(path.join(root, "src/content/notes/ignore.txt"), "not markdown");

afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

async function load({ prod = false } = {}) {
	vi.resetModules();
	vi.spyOn(process, "cwd").mockReturnValue(root);
	vi.stubEnv("NODE_ENV", prod ? "production" : "test");
	const { satteriWikiLinksPlugin } = await import("@/plugins/wiki-links");
	return (source: string) => render(source, { mdastPlugins: [satteriWikiLinksPlugin()] }).html;
}

describe("satteriWikiLinksPlugin", () => {
	let md: (s: string) => string;
	beforeEach(async () => {
		md = await load();
	});

	it("links to a note using its title as the text", () => {
		expect(md("See [[welcome]].")).toBe(
			'<p>See <a href="/notes/welcome/" class="wiki-link wiki-link-note" data-wiki-target="note:welcome">Welcome to the Garden</a>.</p>\n',
		);
	});

	it("resolves by title, slugged file name and folder id", () => {
		expect(md("[[An Idea]]")).toContain('href="/notes/seedlings/my-idea/"');
		expect(md("[[seedlings/my-idea]]")).toContain('href="/notes/seedlings/my-idea/"');
		expect(md("[[Guides]]")).toContain('href="/notes/guides/"');
	});

	it("uses a custom label and links to headings", () => {
		expect(md("[[hello-world|read this]]")).toMatch(
			/href="\/posts\/hello-world\/"[^>]*>read this<\/a>/,
		);
		expect(md("[[hello-world#Getting Started]]")).toMatch(
			/href="\/posts\/hello-world\/#getting-started"[^>]*>Hello World › Getting Started<\/a>/,
		);
	});

	it("respects a slug frontmatter override", () => {
		expect(md("[[Renamed]]")).toContain('href="/posts/custom-slug/"');
	});

	it("links journal entries and drafts outside production", () => {
		expect(md("[[journal/Day One]]")).toContain('class="wiki-link wiki-link-journal"');
		expect(md("[[Secret Post]]")).toContain('href="/posts/secret/"');
	});

	it("marks unresolved links as missing and warns", () => {
		const html = md("[[nowhere|Somewhere]]");
		expect(html).toContain('<span class="wiki-link wiki-link-missing"');
		expect(html).toContain(">Somewhere</span>");
		expect(console.warn).toHaveBeenCalledWith("[wiki-links] Could not resolve [[nowhere]]");
	});

	it("keeps the text around several links in one node", () => {
		const html = md("a [[welcome]] b [[hello-world]] c");
		expect(html).toMatch(
			/^<p>a <a [^>]+>Welcome to the Garden<\/a> b <a [^>]+>Hello World<\/a> c<\/p>/,
		);
	});

	it("leaves wiki-link syntax inside code alone", () => {
		expect(md("`[[welcome]]`")).toBe("<p><code>[[welcome]]</code></p>\n");
	});

	it("leaves text without wiki-links alone", () => {
		expect(md("Just [brackets] here")).toBe("<p>Just [brackets] here</p>\n");
	});
});

describe("satteriWikiLinksPlugin in production", () => {
	it("does not link to draft posts or journal entries", async () => {
		const md = await load({ prod: true });
		expect(md("[[Secret Post]]")).toContain("wiki-link-missing");
		expect(md("[[journal/Day One]]")).toContain("wiki-link-missing");
		expect(md("[[Hello World]]")).toContain('href="/posts/hello-world/"');
	});
});
