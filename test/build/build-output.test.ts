/**
 * Smoke tests for the built site. Run `pnpm build` first (or `pnpm test:build`, which does both).
 * Skipped when there is no dist/ folder, so `pnpm test` stays fast.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { GardenData } from "@/scripts/garden-data";

const DIST = path.resolve("dist");
const SITE = "https://weisgarden.surge.sh";
const built = fs.existsSync(path.join(DIST, "index.html"));

const htmlFiles = built
	? fs
			.readdirSync(DIST, { recursive: true, encoding: "utf8" })
			.filter((f) => f.endsWith(".html") && !f.startsWith("pagefind"))
	: [];
const read = (rel: string) => fs.readFileSync(path.join(DIST, rel), "utf8");

/** Value of the `attr` attribute on the first `<meta>` whose `key` attribute is `value`, in any order */
function meta(html: string, key: string, value: string, attr = "content") {
	for (const [tag] of html.matchAll(/<meta\s[^>]*>/g)) {
		if (!tag.includes(`${key}="${value}"`)) continue;
		return tag.match(new RegExp(`\\s${attr}="([^"]*)"`))?.[1];
	}
	return undefined;
}

/** Does a site path like `/notes/foo/` or `/rss.xml` map to a built file? */
function exists(sitePath: string) {
	const clean = decodeURIComponent(sitePath.split(/[?#]/)[0] ?? "");
	const file = path.join(DIST, clean);
	if (!file.startsWith(DIST)) return false;
	return (
		(fs.existsSync(file) && fs.statSync(file).isFile()) ||
		fs.existsSync(path.join(file, "index.html")) ||
		fs.existsSync(`${file.replace(/\/$/, "")}.html`)
	);
}

/** The internal links and assets an HTML page points at, as root-relative paths */
function internalRefs(rel: string, html: string): string[] {
	const pageUrl = new URL(`/${rel.replace(/(^|\/)index\.html$/, "$1")}`, SITE);
	const refs: string[] = [];
	for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
		const raw = (m[1] ?? "").replace(/&amp;/g, "&");
		if (/^(#|mailto:|tel:|data:|javascript:|\{)/.test(raw)) continue;
		let url: URL;
		try {
			url = new URL(raw, pageUrl);
		} catch {
			continue;
		}
		if (url.origin !== SITE) continue;
		refs.push(url.pathname);
	}
	return refs;
}

describe.skipIf(!built)("build output", () => {
	it.each([
		"index.html",
		"404.html",
		"about/index.html",
		"posts/index.html",
		"notes/index.html",
		"journal/index.html",
		"tags/index.html",
		"graph/index.html",
		"support/index.html",
		"rss.xml",
		"notes/rss.xml",
		"garden.json",
		"sitemap-index.xml",
		"robots.txt",
		"manifest.webmanifest",
		"pagefind/pagefind.js",
	])("contains %s", (file) => {
		expect(fs.existsSync(path.join(DIST, file))).toBe(true);
	});

	it.each(htmlFiles.map((f) => [f]))("%s has the basic page metadata", (file) => {
		const html = read(file);
		// redirect stubs are tiny pages with a meta refresh
		if (/<meta http-equiv="refresh"/i.test(html)) return;
		expect(html).toMatch(/<html[^>]*\slang="en-US"/);
		expect(html).toMatch(/<title>[^<]+<\/title>/);
		expect(meta(html, "name", "description")).toBeTruthy();
		expect(meta(html, "name", "viewport")).toBeTruthy();
	});

	it.each(htmlFiles.map((f) => [f]))("%s has no broken internal links", (file) => {
		const broken = [...new Set(internalRefs(file, read(file)))].filter((p) => !exists(p));
		expect(broken).toEqual([]);
	});

	it.each(htmlFiles.map((f) => [f]))("%s has no unresolved wiki-links", (file) => {
		const missing = [...read(file).matchAll(/class="wiki-link wiki-link-missing"[^>]*title="([^"]*)"/g)].map(
			(m) => m[1],
		);
		expect(missing).toEqual([]);
	});

	it("garden.json is consistent and every node has a page", () => {
		const data: GardenData = JSON.parse(read("garden.json"));
		expect(data.nodes.length).toBeGreaterThan(0);
		const keys = new Set(data.nodes.map((n) => n.key));
		expect(keys.size).toBe(data.nodes.length);
		for (const l of data.links) expect(keys.has(l.source) && keys.has(l.target)).toBe(true);
		const pageless = data.nodes.filter((n) => !exists(n.url)).map((n) => n.url);
		expect(pageless).toEqual([]);
	});

	it("feeds and sitemap only point at pages that exist", () => {
		const urls = ["rss.xml", "notes/rss.xml", "sitemap-0.xml"].flatMap((f) =>
			[...read(f).matchAll(/<(?:link|loc)>([^<]+)<\/(?:link|loc)>/g)].map((m) => m[1] ?? ""),
		);
		const missing = urls
			.map((u) => new URL(u))
			.filter((u) => u.origin === SITE && !exists(u.pathname))
			.map((u) => u.pathname);
		expect(missing).toEqual([]);
	});

	it("does not publish draft posts or journal entries", () => {
		const content = path.resolve("src/content");
		const drafts = ["posts", "journal"].flatMap((dir) =>
			fs
				.readdirSync(path.join(content, dir), { recursive: true, encoding: "utf8" })
				.filter((f) => /\.mdx?$/.test(f))
				.filter((f) => /^draft:\s*true\s*$/m.test(fs.readFileSync(path.join(content, dir, f), "utf8")))
				.map((f) => `${dir}/${f.replace(/\.mdx?$/, "").replace(/\/index$/, "")}`),
		);
		const garden: GardenData = JSON.parse(read("garden.json"));
		for (const draft of drafts) {
			const slug = draft.split("/").at(-1) ?? "";
			expect(garden.nodes.some((n) => n.url.includes(`/${slug}/`))).toBe(false);
		}
	});

	it("generates an og-image for every post page", () => {
		const posts = htmlFiles.filter(
			(f) => /^posts\/(?!archive\/|\d+\/|index\.html)/.test(f) && !/<meta http-equiv="refresh"/i.test(read(f)),
		);
		expect(posts.length).toBeGreaterThan(0);
		for (const post of posts) {
			const og = meta(read(post), "property", "og:image");
			expect(og, post).toBeDefined();
			expect(exists(new URL(og ?? "", SITE).pathname), `${post} -> ${og}`).toBe(true);
		}
	});
});
