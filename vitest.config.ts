import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/**
 * Three projects:
 *  - unit:    fast tests of src/ with Astro's virtual modules mocked        (pnpm test)
 *  - content: checks the real files in src/content                          (pnpm test:content)
 *  - build:   smoke tests of dist/, skipped when there's no build           (pnpm test:build)
 */
export default defineConfig({
	resolve: {
		alias: [
			{ find: /^@\//, replacement: `${r("./src")}/` },
			// Astro's virtual modules only exist inside an Astro build, so tests use stand-ins.
			{ find: "astro:content", replacement: r("./test/mocks/astro-content.ts") },
			{ find: "astro:config/server", replacement: r("./test/mocks/astro-config-server.ts") },
			{ find: "astro:env/server", replacement: r("./test/mocks/astro-env-server.ts") },
		],
	},
	test: {
		environment: "node",
		env: { SITE: "https://weisgarden.surge.sh/" },
		setupFiles: ["test/setup.ts"],
		restoreMocks: true,
		unstubEnvs: true,
		unstubGlobals: true,
		projects: [
			{ extends: true, test: { name: "unit", include: ["test/unit/**/*.test.ts"] } },
			{ extends: true, test: { name: "content", include: ["test/content/**/*.test.ts"] } },
			{ extends: true, test: { name: "build", include: ["test/build/**/*.test.ts"] } },
		],
		coverage: {
			provider: "v8",
			include: ["src/**/*.ts"],
			exclude: ["src/**/*.d.ts", "src/types.ts", "src/scripts/garden-graph.ts"],
			reporter: ["text", "html", "lcov"],
		},
	},
});
