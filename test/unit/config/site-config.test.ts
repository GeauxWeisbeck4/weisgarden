import { describe, expect, it } from "vitest";
import { expressiveCodeOptions, menuLinks, siteConfig } from "@/site.config";

describe("siteConfig", () => {
	it("has an absolute https site url ending in a slash", () => {
		const url = new URL(siteConfig.url);
		expect(url.protocol).toBe("https:");
		expect(siteConfig.url.endsWith("/")).toBe(true);
	});

	it("uses a valid language tag", () => {
		expect(() => new Intl.DateTimeFormat(siteConfig.lang)).not.toThrow();
		expect(Intl.getCanonicalLocales(siteConfig.lang)).toEqual([siteConfig.lang]);
	});
});

describe("menuLinks", () => {
	it("are unique, root-relative paths", () => {
		const paths = menuLinks.map((l) => l.path);
		expect(new Set(paths).size).toBe(paths.length);
		for (const p of paths) expect(p).toMatch(/^\/[a-z]/);
	});
});

describe("expressiveCodeOptions.themeCssSelector", () => {
	const select = expressiveCodeOptions.themeCssSelector as (
		theme: { name: string; type: string },
		ctx: { styleVariants: { theme: { name: string; type: string } }[] },
	) => string;
	const dark = { name: "dracula", type: "dark" };
	const light = { name: "github-light", type: "light" };

	it("maps the dark and light themes to the site's data-theme switch", () => {
		const ctx = { styleVariants: [{ theme: dark }, { theme: light }] };
		expect(select(dark, ctx)).toBe("[data-theme='dark']");
		expect(select(light, ctx)).toBe("[data-theme='light']");
	});

	it("falls back to the theme name for extra or single themes", () => {
		const other = { name: "nord", type: "dark" };
		expect(
			select(other, { styleVariants: [{ theme: dark }, { theme: light }, { theme: other }] }),
		).toBe('[data-theme="nord"]');
		expect(select(dark, { styleVariants: [{ theme: dark }] })).toBe('[data-theme="dracula"]');
	});
});
