import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GardenData } from "@/scripts/garden-data";
import { makeJournal, makeNote, makePost } from "../../fixtures/entries";
import { setCollections } from "../../mocks/astro-content";

async function getGardenJson(): Promise<{ res: Response; data: GardenData }> {
	vi.resetModules(); // garden.ts caches its entries per module instance
	const { GET } = await import("@/pages/garden.json");
	const res = await (GET as () => Promise<Response>)();
	return { res, data: await res.clone().json() };
}

beforeEach(() => {
	setCollections({
		note: [
			makeNote({ id: "welcome", title: "Welcome", tags: ["meta"], body: "Go to [[Post A]]." }),
			makeNote({ id: "seedlings/idea", title: "Idea", tags: ["ideas"] }),
		],
		post: [
			makePost({ id: "post-a", title: "Post A", tags: ["meta", "astro"] }),
			makePost({ id: "projects/b", title: "B", filePath: "src/content/posts/projects/b.md" }),
		],
		journal: [
			makeJournal({ id: "d1", sprint: 2, tags: ["journal"] }),
			makeJournal({ id: "d2", sprint: 10 }),
		],
	});
});

describe("GET /garden.json", () => {
	it("responds with JSON", async () => {
		const { res } = await getGardenJson();
		expect(res.headers.get("Content-Type")).toBe("application/json");
	});

	it("lists sections ordered by kind then name, with a colour index", async () => {
		const { data } = await getGardenJson();
		expect(data.sections.map((s) => [s.key, s.color])).toEqual([
			["section:note:general", 0],
			["section:note:seedlings", 1],
			["section:post:blog", 2],
			["section:post:projects", 3],
			["section:journal:journal", 4],
		]);
	});

	it("lists tags alphabetically, linking only those used by posts", async () => {
		const { data } = await getGardenJson();
		expect(data.tags).toEqual([
			{ key: "tag:astro", name: "#astro", url: "/tags/astro/" },
			{ key: "tag:ideas", name: "#ideas" },
			{ key: "tag:journal", name: "#journal" },
			{ key: "tag:meta", name: "#meta", url: "/tags/meta/" },
		]);
	});

	it("lists sprints in numeric order", async () => {
		const { data } = await getGardenJson();
		expect(data.sprints).toEqual([
			{ key: "sprint:2", name: "Sprint 2", url: "/journal/sprint/2/" },
			{ key: "sprint:10", name: "Sprint 10", url: "/journal/sprint/10/" },
		]);
	});

	it("serialises every entry as a node", async () => {
		const { data } = await getGardenJson();
		expect(data.nodes).toHaveLength(6);
		const welcome = data.nodes.find((n) => n.key === "note:welcome");
		expect(welcome).toEqual({
			key: "note:welcome",
			kind: "note",
			title: "Welcome",
			url: "/notes/welcome/",
			section: "section:note:general",
			tags: ["tag:meta"],
			date: "Jan 1, 2026",
			description: "",
			excerpt: "Go to Post A.",
			status: [],
		});
		expect(data.nodes.find((n) => n.key === "journal:d1")?.sprint).toBe("sprint:2");
		expect(welcome).not.toHaveProperty("sprint");
	});

	it("includes resolved links, all pointing at existing nodes", async () => {
		const { data } = await getGardenJson();
		expect(data.links).toContainEqual({ source: "note:welcome", target: "post:post-a" });
		const keys = new Set(data.nodes.map((n) => n.key));
		for (const l of data.links) {
			expect(keys.has(l.source) && keys.has(l.target)).toBe(true);
		}
	});

	it("every node references a known section, tag and sprint", async () => {
		const { data } = await getGardenJson();
		const sections = new Set(data.sections.map((s) => s.key));
		const tags = new Set(data.tags.map((t) => t.key));
		const sprints = new Set(data.sprints.map((s) => s.key));
		for (const node of data.nodes) {
			expect(sections.has(node.section)).toBe(true);
			for (const t of node.tags) expect(tags.has(t)).toBe(true);
			if (node.sprint) expect(sprints.has(node.sprint)).toBe(true);
		}
	});
});
