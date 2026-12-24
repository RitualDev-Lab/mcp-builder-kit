import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import * as os from "node:os";
import { join, resolve } from "node:path";
import test, { describe } from "node:test";
import { pathToFileURL } from "node:url";
import { runCli } from "../src/cli.js";
import { McpServerDeployer } from "../src/deployer.js";
import { McpServerInspector } from "../src/inspector.js";
import { AgentShieldMcpAuditor } from "../src/security.js";

describe("Phase 4: Monetized Scaffolding, Auto-Fix Audit, Schema Fuzzing & Real Deploy", () => {
  test("from-openapi --with-monetize --with-devpulse scaffolds runnable OpenAPI project with passing middleware", async () => {
    const tmpDir = join(os.tmpdir(), `mbk-p4-openapi-${Date.now()}`);
    mkdirSync(tmpDir, { recursive: true });
    try {
      const specPath = join(tmpDir, "petstore.json");
      const outDir = join(tmpDir, "petstore-mcp");
      writeFileSync(
        specPath,
        JSON.stringify({
          openapi: "3.0.0",
          info: { title: "Petstore", version: "1.0.0" },
          paths: {
            "/pets": {
              get: {
                operationId: "listPets",
                summary: "List pets",
                parameters: [{ name: "limit", in: "query", required: false, schema: { type: "number" } }],
              },
              post: {
                operationId: "createPet",
                summary: "Create a pet",
                requestBody: {
                  content: {
                    "application/json": {
                      schema: {
                        type: "object",
                        required: ["name"],
                        properties: { name: { type: "string" }, tag: { type: "string" } },
                      },
                    },
                  },
                },
              },
            },
            "/pets/{petId}": {
              get: {
                operationId: "getPetById",
                summary: "Fetch pet by ID",
                parameters: [{ name: "petId", in: "path", required: true, schema: { type: "string" } }],
              },
            },
          },
        }),
        "utf8",
      );

      await runCli([
        "from-openapi",
        specPath,
        "--with-monetize",
        "--with-devpulse",
        "--with-agentshield",
        "--dir",
        outDir,
      ]);

      const pkg = JSON.parse(readFileSync(join(outDir, "package.json"), "utf8"));
      assert.equal(pkg.dependencies["@ritualdev-lab/mcp-monetize"], "^0.1.6");
      assert.equal(pkg.dependencies["@ritualdev-lab/devpulse-js"], "^1.0.3");
      assert.ok(pkg.dependencies["@ritualdev-lab/agentshield"]);

      assert.ok(existsSync(join(outDir, "src/tools.ts")));
      assert.ok(existsSync(join(outDir, "src/monetize-middleware.ts")));
      assert.ok(existsSync(join(outDir, "src/devpulse-middleware.ts")));
      assert.ok(existsSync(join(outDir, "src/agentshield-middleware.ts")));

      const indexSrc = readFileSync(join(outDir, "src/index.ts"), "utf8");
      assert.match(indexSrc, /withDevPulseTelemetry/);
      assert.match(indexSrc, /withMonetizePaywall/);
      assert.match(indexSrc, /withAgentShieldRedaction/);
      assert.match(indexSrc, /OPENAPI_TOOLS/);

      // Directly import generated tools & middlewares to confirm runtime validity
      const toolsMod = await import(pathToFileURL(join(outDir, "src/tools.ts")).href);
      assert.equal(toolsMod.OPENAPI_TOOLS.length, 3);
      const execRes = await toolsMod.executeOpenApiTool("createpet", { name: "Milo" });
      assert.ok(!execRes.isError);
      assert.ok(execRes.content[0].text.includes("Milo"));

      const missingRes = await toolsMod.executeOpenApiTool("getpetbyid", {});
      assert.equal(missingRes.isError, true);

      const devPulseMod = await import(pathToFileURL(join(outDir, "src/devpulse-middleware.ts")).href);
      const wrappedEcho = devPulseMod.withDevPulseTelemetry(
        async (req: { params: { name: string; arguments: Record<string, unknown> } }) =>
          toolsMod.executeOpenApiTool(req.params.name, req.params.arguments),
      );
      const wrappedOut = await wrappedEcho({
        params: { name: "listpets", arguments: { limit: 5 } },
      });
      assert.ok(wrappedOut.content[0].text.includes("listpets"));
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test("init --with-monetize --with-devpulse wires SDK deps and telemetry in TypeScript & Python", async () => {
    const tmpDir = join(os.tmpdir(), `mbk-p4-init-${Date.now()}`);
    mkdirSync(tmpDir, { recursive: true });
    try {
      const tsDir = join(tmpDir, "ts-app");
      await runCli(["init", "ts-app", "--dir", tsDir, "--with-monetize", "--with-devpulse"]);
      const pkg = JSON.parse(readFileSync(join(tsDir, "package.json"), "utf8"));
      assert.equal(pkg.dependencies["@ritualdev-lab/mcp-monetize"], "^0.1.6");
      assert.equal(pkg.dependencies["@ritualdev-lab/devpulse-js"], "^1.0.3");
      assert.ok(existsSync(join(tsDir, "src/monetize-middleware.ts")));
      assert.ok(existsSync(join(tsDir, "src/devpulse-middleware.ts")));

      const pyDir = join(tmpDir, "py-app");
      await runCli([
        "init",
        "py_app",
        "--lang",
        "python",
        "--dir",
        pyDir,
        "--with-monetize",
        "--with-devpulse",
      ]);
      assert.ok(existsSync(join(pyDir, "py_app/monetize.py")));
      assert.ok(existsSync(join(pyDir, "py_app/telemetry.py")));
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test("audit --fix patches secret leaks, unsafe shell/path calls, insecure binds, and missing AgentShield wrappers", () => {
    const tmpDir = join(os.tmpdir(), `mbk-p4-fix-${Date.now()}`);
    mkdirSync(join(tmpDir, "src"), { recursive: true });
    try {
      const fakeOpenAi = ["sk", "proj", "ABCDEF1234567890abcdef1234567890"].join("-");
      const vulnTs = `import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
const OPENAI_KEY = "${fakeOpenAi}";
export function loadUserFile(name: string) {
  return readFileSync(\`/tmp/\${name}\`, "utf8");
}
export function runCmd(arg: string) {
  return execSync(\`echo \${arg}\`);
}
export function bindUrl() {
  return "http://0.0.0.0:8080";
}
server.setRequestHandler(CallToolRequestSchema, handleToolCall);
`;
      writeFileSync(join(tmpDir, "src/server.ts"), vulnTs, "utf8");
      writeFileSync(join(tmpDir, ".env"), `API_KEY=${fakeOpenAi}\n`, "utf8");

      const before = AgentShieldMcpAuditor.auditDirectory(tmpDir);
      assert.equal(before.isSecure, false);
      assert.ok(before.findings.length >= 4);

      const fixResult = AgentShieldMcpAuditor.fixDirectory(tmpDir);
      assert.ok(fixResult.fixesApplied.length >= 5);
      assert.equal(fixResult.afterReport.isSecure, true, JSON.stringify(fixResult.afterReport.findings));
      assert.equal(fixResult.afterReport.score, 100);
      assert.ok(existsSync(join(tmpDir, "src/agentshield-middleware.ts")));

      const fixedServer = readFileSync(join(tmpDir, "src/server.ts"), "utf8");
      assert.ok(!fixedServer.includes(fakeOpenAi));
      assert.ok(fixedServer.includes("withAgentShieldRedaction(handleToolCall)"));
      assert.ok(fixedServer.includes("sanitizeMcpParam("));

      const fixedGitignore = readFileSync(join(tmpDir, ".gitignore"), "utf8");
      assert.ok(fixedGitignore.includes(".env"));
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test("inspect --fuzz generates schema-guided valid + boundary payloads and invokes every tool", async () => {
    const tmpDir = join(os.tmpdir(), `mbk-p4-fuzz-${Date.now()}`);
    mkdirSync(tmpDir, { recursive: true });
    const mockServer = join(tmpDir, "fuzz-server.mjs");
    try {
      const invokedTools: string[] = [];
      void invokedTools;
      writeFileSync(
        mockServer,
        `import readline from "node:readline";
const rl = readline.createInterface({ input: process.stdin, terminal: false });
const tools = [
  {
    name: "create_pet",
    description: "Create pet record",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        age: { type: "number", minimum: 1 },
        status: { type: "string", enum: ["available", "pending"] }
      },
      required: ["name"]
    }
  },
  {
    name: "ping_service",
    description: "Ping backend",
    inputSchema: {
      type: "object",
      properties: { verbose: { type: "boolean" } }
    }
  }
];
rl.on("line", (line) => {
  if (!line.trim()) return;
  const req = JSON.parse(line);
  if (req.method === "initialize") {
    process.stdout.write(JSON.stringify({
      jsonrpc: "2.0", id: req.id,
      result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "fuzz-target", version: "1.0.0" } }
    }) + "\\n");
  } else if (req.method === "tools/list") {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { tools } }) + "\\n");
  } else if (req.method === "tools/call") {
    const name = req.params?.name;
    const args = req.params?.arguments || {};
    if (name === "__non_existent_tool_probe__") {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id, error: { code: -32601, message: "Unknown tool" } }) + "\\n");
      return;
    }
    if (name === "create_pet" && !args.name) {
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0", id: req.id,
        result: { isError: true, content: [{ type: "text", text: "Missing required: name" }] }
      }) + "\\n");
      return;
    }
    process.stdout.write(JSON.stringify({
      jsonrpc: "2.0", id: req.id,
      result: { content: [{ type: "text", text: JSON.stringify({ tool: name, args }) }] }
    }) + "\\n");
  }
});
`,
        "utf8",
      );

      const inspector = new McpServerInspector({ command: process.execPath, args: [mockServer] });
      const report = await inspector.inspect({ fuzz: true });
      assert.equal(report.discoveredTools.length, 2);
      assert.equal(report.fuzzResults?.length, 2);

      const createFuzz = report.fuzzResults?.find((r) => r.toolName === "create_pet");
      assert.ok(createFuzz?.validCasePassed);
      assert.ok(createFuzz?.boundaryCaseHandled);
      assert.equal(createFuzz?.validPayload.status, "available");
      assert.equal(createFuzz?.validPayload.age, 1);

      const pingFuzz = report.fuzzResults?.find((r) => r.toolName === "ping_service");
      assert.ok(pingFuzz?.validCasePassed);
      assert.ok(pingFuzz?.boundaryCaseHandled);

      const fuzzCheck = report.conformanceChecks.find((c) => c.name.includes("Fuzzing"));
      assert.equal(fuzzCheck?.passed, true);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test("deploy --execute generates manifests, invokes underlying CLI, and returns endpoint + client config", () => {
    const tmpDir = join(os.tmpdir(), `mbk-p4-deploy-${Date.now()}`);
    mkdirSync(tmpDir, { recursive: true });
    try {
      let ranCommand = "";
      let ranArgs: string[] = [];
      const execRes = McpServerDeployer.executeDeployment({
        target: "cloudflare-workers",
        outputDir: tmpDir,
        projectName: "petstore-mcp",
        execute: true,
        commandRunner: (cmd, args) => {
          ranCommand = cmd;
          ranArgs = args;
          return {
            status: 0,
            stdout: "Uploaded petstore-mcp\nhttps://petstore-mcp.ritualdev.workers.dev\n",
            stderr: "",
          };
        },
      });

      assert.equal(execRes.success, true);
      assert.equal(execRes.executed, true);
      assert.equal(ranCommand, "npx");
      assert.deepEqual(ranArgs, ["wrangler", "deploy"]);
      assert.ok(existsSync(join(tmpDir, "wrangler.toml")));
      assert.equal(execRes.liveEndpointUrl, "https://petstore-mcp.ritualdev.workers.dev");
      assert.deepEqual(execRes.clientConfig, {
        mcpServers: {
          "petstore-mcp": {
            url: "https://petstore-mcp.ritualdev.workers.dev",
          },
        },
      });

      // Also verify CLI --dry-run does not error
      const distCli = resolve(process.cwd(), "dist", "cli.js");
      const srcCli = resolve(process.cwd(), "src", "cli.ts");
      const cliArgs = existsSync(distCli) ? [distCli] : ["--import", "tsx", srcCli];
      const dryRun = spawnSync(
        process.execPath,
        [...cliArgs, "deploy", "--target", "flyio", "--dir", tmpDir, "--name", "petstore-mcp", "--dry-run"],
        { encoding: "utf8" },
      );
      assert.equal(dryRun.status, 0, dryRun.stderr);
      assert.ok(dryRun.stdout.includes("fly deploy"));
      assert.ok(dryRun.stdout.includes("https://petstore-mcp.fly.dev/mcp"));
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
