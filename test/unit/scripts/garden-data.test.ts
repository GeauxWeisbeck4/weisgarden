// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

const sample = {
	sections: [{ key: "s", name: "S", kind: "note", url: "/s/", color: 0 }],
	tags: [],
	sprints: [{ key: "sprint:1", name: "Sprint 1", url: "/journal/sprint/1/" }],
	nodes: [],
	links: [],
};

let garden: typeof import("@/scripts/garden-data");
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(async () => {
	vi.resetModules(); // loadGarden() memoises its promise per module instance
	garden = await import("@/scripts/garden-data");
	fetchMock = vi.fn();
	vi.stubGlobal("fetch", fetchMock);
	document.head.innerHTML = "";
});

describe("loadGarden", () => {
	it("fetches /garden.json by default", async () => {
		fetchMock.mockResolvedValue({ ok: true, json: async () => sample });
		expect(await garden.loadGarden()).toEqual(sample);
		expect(fetchMock).toHaveBeenCalledWith("/garden.json");
	});

	it("uses the cache-busted url from the garden-data meta tag", async () => {
		document.head.innerHTML = '<meta name="garden-data" content="/garden.json?v=abc">';
		fetchMock.mockResolvedValue({ ok: true, json: async () => sample });
		await garden.loadGarden();
		expect(fetchMock).toHaveBeenCalledWith("/garden.json?v=abc");
	});

	it("only fetches once", async () => {
		fetchMock.mockResolvedValue({ ok: true, json: async () => sample });
		const [a, b] = await Promise.all([garden.loadGarden(), garden.loadGarden()]);
		expect(a).toBe(b);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it("fills in sprints missing from an older garden.json", async () => {
		const { sprints: _, ...old } = sample;
		fetchMock.mockResolvedValue({ ok: true, json: async () => old });
		expect((await garden.loadGarden()).sprints).toEqual([]);
	});

	it.each([
		["a non-OK response", () => fetchMock.mockResolvedValue({ ok: false })],
		["a network error", () => fetchMock.mockRejectedValue(new Error("offline"))],
	])("returns an empty garden on %s", async (_, arrange) => {
		arrange();
		expect(await garden.loadGarden()).toEqual({
			sections: [],
			tags: [],
			sprints: [],
			nodes: [],
			links: [],
		});
	});
});

describe("normalisePath", () => {
	it.each([
		["/notes/foo", "/notes/foo/"],
		["/notes/foo/", "/notes/foo/"],
		["/notes/foo/index.html", "/notes/foo/"],
		["/", "/"],
		["/notes/caf%C3%A9", "/notes/café/"],
	])("%j -> %j", (input, expected) => {
		expect(garden.normalisePath(input)).toBe(expected);
	});
});
