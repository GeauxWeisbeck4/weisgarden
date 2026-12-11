/**
 * Checks the real files in src/content: valid frontmatter, resolvable wiki-links and references,
 * and no links that only work on disk. Catches content mistakes before a build or deploy does.
 */
import fs from "node:fs";
import path from "node:path";
import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { collections } from "@/content.config";
import {
	createWikiResolver,
	type GardenKind,
	githubSlug,
	parseWikiLinks,
	stripCode,
	type WikiRef,
} from "@/utils/wikiLinks";

const CONTENT = path.resolve("src/content");
const DIRS = { note: "notes", post: "posts", journal: "journal", tag: "tags" } as const;
type Collection = keyof typeof DIRS;

interface ContentFile {
	collection: Collection;
	file: string;
	id: string;
	// biome-ignore lint/suspicious/noExplicitAny: raw frontmatter
	frontmatter: Record<string, any>;
	body: string;
}

function readCollection(collection: Collection): ContentFile[] {
	const dir = path.join(CONTENT, DIRS[collection]);
	if (!fs.existsSync(dir)) return [];
	return fs
		.readdirSync(dir, { recursive: true, encoding: "utf8" })
		.filter((f) => /\.mdx?$/.test(f))
		.map((rel) => {
			const source = fs.readFileSync(path.join(dir, rel), "utf8");
			const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
			// yaml-1.1 parses unquoted dates as Dates, like Astro's frontmatter parser
			const frontmatter = match ? (parseYaml(match[1] ?? "", { schema: "yaml-1.1" }) ?? {}) : {};
			const id =
				frontmatter.slug ??
				rel
					.replace(/\\/g, "/")
					.replace(/\.mdx?$/, "")
					.split("/")
					.map(githubSlug)
					.join("/")
					.replace(/\/index$/, "");
			return {
				collection,
				file: path.relative(process.cwd(), path.join(dir, rel)),
				id,
				frontmatter,
				body: match ? (match[2] ?? "") : source,
			};
		});
}

// biome-ignore lint/suspicious/noExplicitAny: schema shapes differ per collection
type AnySchema = z.ZodType<any>;
const schemaOf = (name: Collection): AnySchema => {
	const schema = (collections[name] as { schema: unknown }).schema;
	return (typeof schema === "function" ? schema({ image: () => z.string() }) : schema) as AnySchema;
};

const files = (Object.keys(DIRS) as Collection[]).flatMap(readCollection);
const garden = files.filter(
	(f): f is ContentFile & { collection: GardenKind } => f.collection !== "tag",
);
const label = (f: ContentFile) => f.file;

describe("content files", () => {
	it("found content to check", () => {
		expect(garden.length).toBeGreaterThan(0);
	});

	it.each(files.map((f) => [label(f), f] as const))("%s has valid frontmatter", (_, f) => {
		const result = schemaOf(f.collection).safeParse(f.frontmatter);
		expect(result.success ? [] : result.error.issues).toEqual([]);
	});

	it("has no duplicate ids within a collection", () => {
		const dupes = (Object.keys(DIRS) as Collection[]).flatMap((c) => {
			const ids = files.filter((f) => f.collection === c).map((f) => f.id);
			return ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `${c}:${id}`);
		});
		expect(dupes).toEqual([]);
	});
});

describe("links between entries", () => {
	const refs: WikiRef[] = garden.map((f) => ({
		kind: f.collection,
		id: f.id,
		title: String(f.frontmatter.title ?? f.id),
	}));
	const resolve = createWikiResolver(refs);
	const ids = (kind: GardenKind) =>
		new Set(garden.filter((f) => f.collection === kind).map((f) => f.id));

	it.each(garden.map((f) => [label(f), f] as const))("%s has no broken [[wiki-links]]", (_, f) => {
		const broken = parseWikiLinks(stripCode(f.body))
			.filter((l) => !resolve(l.target))
			.map((l) => l.raw);
		expect(broken).toEqual([]);
	});

	it("journal notes/posts frontmatter references existing entries", () => {
		const notes = ids("note");
		const posts = ids("post");
		const missing = garden
			.filter((f) => f.collection === "journal")
			.flatMap((f) => [
				...(f.frontmatter.notes ?? [])
					.filter((id: string) => !notes.has(id))
					.map((id: string) => `${f.file} -> note:${id}`),
				...(f.frontmatter.posts ?? [])
					.filter((id: string) => !posts.has(id))
					.map((id: string) => `${f.file} -> post:${id}`),
			]);
		expect(missing).toEqual([]);
	});

	it.each(garden.map((f) => [label(f), f] as const))(
		"%s has no links to source paths (they 404 on the site)",
		(_, f) => {
			// `/src/...` and `/public/...` are repo paths, and `foo.md` is a source file; on the site
			// they're `/notes/foo/`, `/resources/x.pdf` etc. Use [[wiki-links]] for entries.
			const bad = [...stripCode(f.body).matchAll(/\]\(\s*<?([^)\s>]+)/g)]
				.map((m) => m[1] ?? "")
				.filter((href) => !/^[a-z][a-z0-9+.-]*:/i.test(href)) // external, mailto: ...
				.filter((href) => /^(\.\.?\/|\/)*(src|public)\//.test(href) || /\.mdx?(#.*)?$/.test(href));
			expect(bad).toEqual([]);
		},
	);
});
