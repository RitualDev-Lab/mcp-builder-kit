import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const FALLBACK_VERSION = "1.2.6";

/**
 * Resolves the package version dynamically from package.json.
 */
export function getPackageVersion(): string {
  try {
    const currentDir = dirname(fileURLToPath(import.meta.url));
    const candidates = [
      resolve(currentDir, "../package.json"),
      resolve(currentDir, "../../package.json"),
    ];

    for (const pkgPath of candidates) {
      if (!existsSync(pkgPath)) continue;
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
        name?: string;
        version?: string;
      };
      if (pkg.version && (!pkg.name || pkg.name === "@ritualdev-lab/mcp-builder-kit")) {
        return pkg.version;
      }
    }
  } catch {
    // Fallback to static version if package.json cannot be read
  }

  return FALLBACK_VERSION;
}
