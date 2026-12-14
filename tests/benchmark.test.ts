import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test, { describe } from "node:test";
import { McpBenchmarkEngine } from "../src/benchmark.js";
import { runCli } from "../src/cli.js";

async function captureConsoleLog(fn: () => Promise<void>): Promise<string> {
  const originalLog = console.log;
  const lines: string[] = [];
  console.log = (...args: unknown[]) => {
    lines.push(args.map((a) => String(a)).join(" "));
  };
  try {
    await fn();
  } finally {
    console.log = originalLog;
  }
  return lines.join("\n");
}

describe("mcp-builder-kit Performance & Conversion Benchmark Suite", () => {
  test("generates synthetic OpenAPI specification with customizable endpoint scale", () => {
    const spec = McpBenchmarkEngine.generateMockOpenApi(5);
    assert.equal(spec.openapi, "3.0.0");
    const paths = spec.paths as Record<string, unknown>;
    assert.ok(paths["/api/v1/resource_1/{id}"]);
    assert.ok(paths["/api/v1/resource_5/{id}"]);
  });

  test("runs conversion and scaffolding benchmark within sub-50ms latency SLO", () => {
    const metrics = McpBenchmarkEngine.runBenchmark(10, 5);

    assert.equal(metrics.iterations, 10);
    assert.ok(metrics.openApiEndpointsConverted > 0);
    assert.ok(metrics.avgConversionMs >= 0);
    assert.ok(metrics.avgToolGenMs >= 0);
    assert.ok(metrics.throughputEndpointsPerSec > 0);
    assert.strictEqual(metrics.passed, true, "Benchmark must pass under latency budget");
  });

  test("formats shareable Markdown summary with dynamic version and next-step CTA", () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as {
      version: string;
    };
    const metrics = McpBenchmarkEngine.runBenchmark(5, 5);
    const md = McpBenchmarkEngine.formatMarkdownSummary(metrics);

    assert.ok(md.includes(`(v${pkg.version})`));
    assert.ok(md.includes("| Metric | Value |"));
    assert.ok(md.includes("OpenAPI Endpoints Converted"));
    assert.ok(md.includes("npx -y @ritualdev-lab/mcp-builder-kit init my-server"));
  });

  test("CLI benchmark --sample and demo emit next-step CTA and support --markdown", async () => {
    const sampleOut = await captureConsoleLog(() =>
      runCli(["benchmark", "--sample", "--iterations", "5"]),
    );
    assert.ok(sampleOut.includes("sample demo & benchmark"));
    assert.ok(sampleOut.includes("npx -y @ritualdev-lab/mcp-builder-kit init my-server"));

    const markdownOut = await captureConsoleLog(() =>
      runCli(["benchmark", "--sample", "--markdown", "--iterations", "5"]),
    );
    assert.ok(markdownOut.includes("## ⚡ mcp-builder-kit Benchmark Summary"));
    assert.ok(markdownOut.includes("| OpenAPI Endpoints Converted |"));
    assert.ok(markdownOut.includes("npx -y @ritualdev-lab/mcp-builder-kit init my-server"));

    const demoOut = await captureConsoleLog(() => runCli(["demo", "--iterations", "5"]));
    assert.ok(demoOut.includes("npx -y @ritualdev-lab/mcp-builder-kit init my-server"));

    const demoMdOut = await captureConsoleLog(() =>
      runCli(["demo", "--markdown", "--iterations", "5"]),
    );
    assert.ok(demoMdOut.includes("## ⚡ mcp-builder-kit Benchmark Summary"));
  });
});
