import { describe, expect, it } from "vitest";
import { satteriAdmonitionsPlugin } from "@/plugins/admonitions";
import { satteriGithubCardPlugin } from "@/plugins/github-cards";
import { render } from "../../helpers/markdown";

const md = (source: string) =>
	render(source, { mdastPlugins: [satteriGithubCardPlugin(), satteriAdmonitionsPlugin()] }).html;

describe("satteriGithubCardPlugin", () => {
	it("renders a repo card that fetches repo details", () => {
		const html = md('::github{repo="withastro/astro"}');
		expect(html).toMatch(/<div id="GC-[0-9a-f-]{36}" class="github-card gh-loading">/);
		expect(html).toContain('href="https://github.com/withastro/astro"');
		expect(html).toContain(">withastro/astro</a>");
		expect(html).toContain("https://api.github.com/repos/withastro/astro");
		for (const chip of ["gh-stars", "gh-forks", "gh-license", "gh-language", "gh-description"]) {
			expect(html).toContain(chip);
		}
	});

	it("renders a user card for a single name", () => {
		const html = md('::github{user="GeauxWeisbeck4"}');
		expect(html).toContain("github-card gh-simple gh-loading");
		expect(html).toContain("https://api.github.com/users/GeauxWeisbeck4");
		expect(html).toContain(">GeauxWeisbeck4</a>");
		expect(html).toContain("gh-followers");
	});

	it("accepts full GitHub URLs and trailing slashes", () => {
		const html = md('::github{repo="https://github.com/withastro/astro/"}');
		expect(html).toContain('href="https://github.com/withastro/astro"');
		expect(html).toContain("https://api.github.com/repos/withastro/astro'");
	});

	it("gives every card a unique id", () => {
		const html = md('::github{repo="a/b"}\n\n::github{repo="a/b"}');
		const ids = [...html.matchAll(/id="(GC-[^"]+)"/g)].map((m) => m[1]);
		expect(ids).toHaveLength(2);
		expect(ids[0]).not.toBe(ids[1]);
	});

	it("leaves the directive as text when no repo or user is given", () => {
		const html = md("::github");
		expect(html).not.toContain("github-card");
		expect(html).toContain("::github");
	});

	it("ignores other leaf directives", () => {
		expect(md('::gitlab{repo="a/b"}')).not.toContain("github-card");
	});
});
