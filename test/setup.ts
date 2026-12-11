import { afterEach, beforeEach, vi } from "vitest";
import { resetCollections } from "./mocks/astro-content";

// The code under test logs progress (cache hits, unresolved wiki-links...). Keep test output quiet;
// tests that care about a message assert on these spies.
beforeEach(() => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	vi.spyOn(console, "info").mockImplementation(() => {});
	vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
	resetCollections();
});
