/**
 * In-memory stand-in for Astro's `astro:content` virtual module.
 * Tests seed collections with `setCollections()`; `test/setup.ts` clears them after each test.
 */
import { z } from "astro/zod";

// biome-ignore lint/suspicious/noExplicitAny: entries are test fixtures of any collection
type AnyEntry = any;

// Kept on globalThis so it survives `vi.resetModules()` in tests that need fresh module caches.
const g = globalThis as { __astroContentStore?: Record<string, AnyEntry[]> };
const store = () => (g.__astroContentStore ??= {});

export function setCollections(collections: Record<string, AnyEntry[]>) {
	Object.assign(store(), collections);
}

export function resetCollections() {
	g.__astroContentStore = {};
}

export async function getCollection(
	name: string,
	filter?: (entry: AnyEntry) => unknown,
): Promise<AnyEntry[]> {
	const entries = [...(store()[name] ?? [])];
	return filter ? entries.filter(filter) : entries;
}

export async function getEntry(name: string, id: string) {
	return store()[name]?.find((e) => e.id === id);
}

export const defineCollection = <T>(config: T) => config;

export const reference = (collection: string) => z.string().transform((id) => ({ collection, id }));

/** Loosely typed so fixtures don't have to satisfy the generated content types */
export type CollectionEntry<_C extends string = string> = AnyEntry;
