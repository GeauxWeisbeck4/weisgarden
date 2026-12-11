import { type CompileOptions, type Data, type MarkdownToHtmlResult, markdownToHtml } from "satteri";

/** Render markdown through the real satteri engine with the given plugins, like Astro does */
export function render(
	source: string,
	{
		mdastPlugins = [],
		hastPlugins = [],
	}: Pick<CompileOptions, "mdastPlugins" | "hastPlugins"> = {},
): MarkdownToHtmlResult {
	return markdownToHtml(source, {
		features: { directive: true },
		mdastPlugins,
		hastPlugins,
		// only the frontmatter bag is used by the plugins under test
		data: { astro: { frontmatter: {} } } as unknown as Data,
	}) as MarkdownToHtmlResult;
}
