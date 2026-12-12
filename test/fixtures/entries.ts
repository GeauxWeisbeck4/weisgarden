/** Factories for content collection entries, shaped like what `getCollection()` returns */
import type { CollectionEntry } from "astro:content";

interface Base {
	id: string;
	title?: string;
	body?: string;
	filePath?: string;
	tags?: string[];
}

export function makeNote(
	opts: Base & {
		publishDate?: Date;
		description?: string;
		category?: string;
		status?: string[];
	},
): CollectionEntry<"note"> {
	return {
		id: opts.id,
		collection: "note" as const,
		filePath: opts.filePath ?? `src/content/notes/${opts.id}.md`,
		body: opts.body ?? "",
		data: {
			title: opts.title ?? opts.id,
			description: opts.description,
			category: opts.category,
			publishDate: opts.publishDate ?? new Date(2026, 0, 1, 12),
			tags: opts.tags ?? [],
			status: opts.status ?? [],
		},
	} as unknown as CollectionEntry<"note">;
}

export function makePost(
	opts: Base & {
		publishDate?: Date;
		updatedDate?: Date;
		description?: string;
		draft?: boolean;
		ogImage?: string;
		status?: string[];
	},
): CollectionEntry<"post"> {
	return {
		id: opts.id,
		collection: "post" as const,
		filePath: opts.filePath ?? `src/content/posts/${opts.id}.md`,
		body: opts.body ?? "",
		data: {
			title: opts.title ?? opts.id,
			description: opts.description ?? `About ${opts.id}`,
			publishDate: opts.publishDate ?? new Date(2026, 0, 1, 12),
			updatedDate: opts.updatedDate,
			draft: opts.draft ?? false,
			ogImage: opts.ogImage,
			pinned: false,
			tags: opts.tags ?? [],
			status: opts.status ?? [],
		},
	} as unknown as CollectionEntry<"post">;
}

export function makeJournal(
	opts: Base & {
		date?: Date;
		sprint?: number;
		description?: string;
		draft?: boolean;
		notes?: string[];
		posts?: string[];
	},
): CollectionEntry<"journal"> {
	return {
		id: opts.id,
		collection: "journal" as const,
		filePath: opts.filePath ?? `src/content/journal/${opts.id}.md`,
		body: opts.body ?? "",
		data: {
			title: opts.title ?? opts.id,
			date: opts.date ?? new Date(2026, 0, 1),
			sprint: opts.sprint ?? 1,
			description: opts.description,
			draft: opts.draft ?? false,
			tags: opts.tags ?? [],
			notes: (opts.notes ?? []).map((id) => ({ collection: "note", id })),
			posts: (opts.posts ?? []).map((id) => ({ collection: "post", id })),
		},
	} as unknown as CollectionEntry<"journal">;
}
