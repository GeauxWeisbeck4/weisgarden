import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** A fresh temporary cache directory per test file (each file gets its own module instance) */
export const cacheDir = pathToFileURL(
	`${fs.mkdtempSync(path.join(os.tmpdir(), "weisgarden-test-cache-"))}/`,
);
