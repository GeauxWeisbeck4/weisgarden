import { z } from "astro/zod";
import { describe, expect, it } from "vitest";
import { collections } from "@/content.config";

// `defineCollection` is mocked to return its config, so the real zod schemas are available here.
// biome-ignore lint/suspicious/noExplicitAny: schema shapes differ per collection
type AnySchema = z.ZodType<any>;
const schemaOf = (name: keyof typeof collections): AnySchema => {
	const schema = (collections[name] as { schema: unknown }).schema;
	return (typeof schema === "function" ? schema({ image: () => z.string() }) : schema) as AnySchema;
};

describe("post schema", () => {
	const post = schemaOf("post");
	const base = { title: "T", description: "D", publishDate: "2026-11-01" };

	it("applies defaults", () => {
		const data = post.parse(base);
		expect(data).toMatchObject({ draft: false, pinned: false, tags: [], status: [] });
		expect(data.updatedDate).toBeUndefined();
	});

	it("lower-cases and de-duplicates tags and status", () => {
		const data = post.parse({
			...base,
			tags: ["Astro", "astro", "Web"],
			status: ["Draft", "DRAFT"],
		});
		expect(data.tags).toEqual(["astro", "web"]);
		expect(data.status).toEqual(["draft"]);
	});

	it("turns publish and updated dates into Dates", () => {
		const data = post.parse({ ...base, updatedDate: "2026-11-05" });
		expect(data.publishDate).toBeInstanceOf(Date);
		expect(data.updatedDate).toEqual(new Date("2026-11-05"));
	});

	it("requires a description", () => {
		const { description: _, ...rest } = base;
		expect(post.safeParse(rest).success).toBe(false);
	});
});

describe("note schema", () => {
	const note = schemaOf("note");

	it("accepts ISO datetimes with an offset", () => {
		const data = note.parse({ title: "N", publishDate: "2026-11-01T10:00:00+02:00" });
		expect(data.publishDate).toEqual(new Date("2026-11-01T08:00:00Z"));
	});

	it("rejects a plain date", () => {
		expect(note.safeParse({ title: "N", publishDate: "2026-11-01" }).success).toBe(false);
	});
});

describe("journal schema", () => {
	const journal = schemaOf("journal");
	const base = { title: "J", sprint: 1 };

	it("keeps a YYYY-MM-DD string as local midnight", () => {
		expect(journal.parse({ ...base, date: "2026-11-01" }).date).toEqual(new Date(2026, 10, 1));
	});

	it("converts a YAML date (UTC midnight) to the same local calendar day", () => {
		const yamlDate = new Date(Date.UTC(2026, 10, 1));
		expect(journal.parse({ ...base, date: yamlDate }).date).toEqual(new Date(2026, 10, 1));
	});

	it("passes other date strings to new Date()", () => {
		expect(journal.parse({ ...base, date: "2026-11-01T15:00:00Z" }).date).toEqual(
			new Date("2026-11-01T15:00:00Z"),
		);
	});

	it("requires a positive whole sprint number", () => {
		for (const sprint of [0, -1, 1.5]) {
			expect(journal.safeParse({ ...base, date: "2026-11-01", sprint }).success).toBe(false);
		}
	});

	it("turns note/post references into collection references", () => {
		const data = journal.parse({
			...base,
			date: "2026-11-01",
			notes: ["welcome"],
			posts: ["hello"],
		});
		expect(data.notes).toEqual([{ collection: "note", id: "welcome" }]);
		expect(data.posts).toEqual([{ collection: "post", id: "hello" }]);
	});
});
