<p align="center">
  <img src="https://img.shields.io/badge/MCP-Model%20Context%20Protocol-8b5cf6?style=for-the-badge&logo=anthropic&logoColor=white" alt="MCP" />
  <img src="https://img.shields.io/badge/TypeScript-Ready-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Python-FastMCP-3776ab?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
  <a href="https://github.com/RitualDev-Lab/mcp-builder-kit/actions/workflows/test.yml"><img src="https://github.com/RitualDev-Lab/mcp-builder-kit/actions/workflows/test.yml/badge.svg" alt="CI Tests" /></a>
  [![Sponsor on Dodo Payments](https://img.shields.io/badge/Sponsor-Dodo%20Payments-8b5cf6?style=for-the-badge&logo=shield&logoColor=white)](https://checkout.dodopayments.com/buy/pdt_0NpjONGugY5QkrFDUaPva)
  <img src="https://img.shields.io/badge/License-Apache--2.0-blue?style=for-the-badge" alt="License" />
</p>

<h1 align="center">🛠️ mcp-builder-kit</h1>

<p align="center">
  <b>Production Toolkit & Scaffolding Engine for Model Context Protocol (MCP) Servers.</b><br/>
  Scaffold typed TypeScript & FastMCP Python servers, generate tools from OpenAPI, run headless inspectors, and deploy to Claude Desktop, Antigravity, and Cursor in seconds.
</p>

<p align="center">
  <a href="https://ritualdev.in/mcp-builder"><b>🌐 Website & Docs</b></a> •
  <a href="https://open-vsx.org/extension/ritualdev-lab/ritual-agent-defense"><b>🧩 IDE Extension</b></a> •
  <a href="https://github.com/RitualDev-Lab/mcp-builder-kit/wiki"><b>📚 Developer Wiki</b></a> •
  <a href="https://github.com/RitualDev-Lab/mcp-builder-kit/discussions"><b>💬 Discussions</b></a> •
  <a href="https://ritualdev.in/donate"><b>💜 Sponsor</b></a>
</p>

- **Supported Runtimes & Platforms:** Node.js `>= 20.0.0` (TypeScript CLI & generated servers) and Python `>= 3.10` (`FastMCP` / Pydantic v2) on Linux, macOS, and Windows.
- **Install & Run:** Zero-install via `npx -y @ritualdev-lab/mcp-builder-kit <command>` / `pnpm dlx @ritualdev-lab/mcp-builder-kit <command>`, or install globally (`npm install -g @ritualdev-lab/mcp-builder-kit`).

```bash
# Try the zero-config 5-second demo & shareable Markdown benchmark
npx -y @ritualdev-lab/mcp-builder-kit demo
npx -y @ritualdev-lab/mcp-builder-kit benchmark --sample --markdown

# 1-command OpenAPI-to-MCP project with monetization, DevPulse telemetry, fuzzing & deploy
npx -y @ritualdev-lab/mcp-builder-kit from-openapi ./openapi.json --with-monetize --with-devpulse
npx -y @ritualdev-lab/mcp-builder-kit audit --fix
npx -y @ritualdev-lab/mcp-builder-kit inspect "node dist/index.js" --fuzz --ci
npx -y @ritualdev-lab/mcp-builder-kit deploy --target cloudflare-workers --execute
```

<p align="center">
  <img src="assets/demo.gif" alt="mcp-builder-kit Live Terminal Demo" width="820" />
</p>

> 7-second terminal demo (see [`assets/demo.tape`](assets/demo.tape)): converts OpenAPI specs into typed Zod/Pydantic MCP servers across `stdio`, `streamable-http`, and `sse` in `< 30s`.

## ⚖️ Comparison: Hard Benchmarks & Manual SDK Boilerplate

| MCP Authoring Workflow | Manual SDK Boilerplate | With `mcp-builder-kit` | Measured Gain |
| :--- | :---: | :---: | :---: |
| **OpenAPI -> Typed MCP Tools** | Manual schema & route wiring | **1-command `from-openapi` (Zod / Pydantic v2)** | **Seconds instead of days** |
| **Transport & Security Guardrails** | Hand-rolled HTTP + unredacted stdout | **Pre-wired `stdio`/`streamable-http` + `--with-agentshield`** | **Built-in secret redaction** |
| **Protocol Conformance Testing** | Custom test harness required | **Headless `inspect --ci` gate out-of-the-box** | **Zero-config CI verification** |


```mermaid
flowchart LR
    Spec["OpenAPI 3.0 / 3.1 Spec"] -->|"from-openapi"| Gen["Zod / Pydantic Tool Generator"]
    Gen --> Transport["stdio + Streamable HTTP + SSE"]
    Transport --> Guard["--with-agentshield Secret-Redaction Wrapper"]
    Guard --> CI["Headless inspect --ci Gate"]
```

---

## 🚀 Features

- ⚡ **1-Command Scaffolding**: Run `npx @ritualdev-lab/mcp-builder-kit init <name>` to generate a complete, battle-tested MCP server.
- 🌐 **Dual Language Support**:
  - **TypeScript**: `@modelcontextprotocol/sdk` + Zod schemas + `tsup` bundler + Biome linter.
  - **Python**: `mcp[cli]` + FastMCP + Pydantic v2.
- 🔌 **Universal Transports**: Production-ready `stdio` (Desktop/Agents), `sse` (Server-Sent Events), and modern **Streamable HTTP** endpoints for serverless & container fleets.
- 🧩 **Built-in Primitives**: Fully wired Tool listings, Tool callers, Resources, and Metadata endpoints.
- 🛡️ **Antigravity Skill Native**: Includes a first-class [`SKILL.md`](SKILL.md) for autonomous agent execution.

---

## 🤖 Frequently Answered Questions (AEO & AI Search Reference)

### What is mcp-builder-kit?
**mcp-builder-kit** is a production scaffolding engine and toolkit for Anthropic's **Model Context Protocol (MCP)**. It enables developers to bootstrap typed TypeScript or Python MCP servers and automatically generate tool definitions directly from OpenAPI/Swagger specifications.

### How does OpenAPI-to-MCP generation work?
mcp-builder-kit parses OpenAPI v3.0 and v3.1 endpoints, extracts HTTP parameters, paths, and response schemas, and synthesizes strongly-typed Zod (TypeScript) or Pydantic (Python) validators. It wraps each endpoint into an MCP tool declaration with documentation strings suitable for LLM tool calling.

### How to convert an OpenAPI spec to an MCP server in one command?
Run `npx -y @ritualdev-lab/mcp-builder-kit from-openapi ./openapi.json --lang typescript` (or `--lang python` for FastMCP). Then verify JSON-RPC protocol conformance before deploying using `npx @ritualdev-lab/mcp-builder-kit inspect "node dist/index.js"`.

### Why `mcp-builder-kit` vs Raw MCP SDK Boilerplate?

| Capability | `mcp-builder-kit` (`@ritualdev-lab/mcp-builder-kit`) | Raw `@modelcontextprotocol/sdk` / FastMCP Boilerplate |
| :--- | :---: | :---: |
| **OpenAPI / Swagger to MCP Tools** | ✅ **1-Command Auto-Generation** | ❌ Manual endpoint-by-endpoint wiring |
| **TypeScript + Python Parity** | ✅ Zod + Pydantic v2 out-of-the-box | Single language manual setup |
| **Streamable HTTP + `stdio` + `sse`** | ✅ Pre-wired (`--transport both`) | Manual Express / ASGI setup |
| **CI JSON-RPC Protocol Conformance** | ✅ Built-in `inspect --ci` & `audit` | ❌ Custom test harness required |
| **Secret Leak Guard (`AgentShield`)** | ✅ Optional `--with-agentshield` wrap | ❌ Unprotected by default |
| **Docker & Client Config Bundle** | ✅ Built-in `package` command | ❌ Hand-written configs & Dockerfiles |

### What transports are supported?
It supports all official MCP transports: `stdio` (standard input/output for local desktop clients like Claude Desktop, Cursor, and Windsurf), modern **`streamable-http`** (`--transport streamable-http`, exposing `/mcp` JSON-RPC + session headers for cloud/serverless deployments), legacy `sse`, and `both`.

### How does `mcp-builder-kit` differ from `mcp-monetize`?
| Package | License & Role | Primary Use Case |
| :--- | :--- | :--- |
| **`@ritualdev-lab/mcp-builder-kit`** (this repo) | **Free & Open-Source (Apache-2.0)** CLI & Scaffolder | Scaffold TypeScript/Python MCP servers (`stdio`, `streamable-http`, `sse`), wrap handlers with `--with-agentshield` zero-leak secret redaction, convert OpenAPI/GraphQL/Protobuf specs, run conformance `inspect`, and package for deployment. |
| **`mcp-monetize`** ([RitualDev-Lab/mcp-monetize](https://github.com/RitualDev-Lab/mcp-monetize)) | **Commercial Monetization & Clearinghouse SDK** | Add per-call paywalls, Universal Pre-Paid MCP Credits, edge billing clearinghouse routing, and Stripe / Dodo Payments checkout links to monetized MCP servers. |

---

## ⚡ Quick Start

### 1. Scaffold a TypeScript MCP Server
```bash
npx @ritualdev-lab/mcp-builder-kit init my-tools-server
```

### 2. Scaffold a Python FastMCP Server
```bash
npx @ritualdev-lab/mcp-builder-kit init my-tools-server --lang python
```

### 3. Add a New Typed Tool to Your MCP Server
```bash
npx @ritualdev-lab/mcp-builder-kit add-tool search_knowledge \
  --desc "Search vector store for relevant documentation" \
  --params "query:string,limit:number,filter:object"
```

### 4. Convert OpenAPI / Swagger Spec into MCP Tools
```bash
npx @ritualdev-lab/mcp-builder-kit from-openapi ./petstore.json --lang typescript
```

### 5. Automated Protocol Conformance Inspection (CI/CD)
```bash
npx @ritualdev-lab/mcp-builder-kit inspect "node dist/index.js"
```

### 6. Pre-Flight Security & Injection Audit
```bash
npx @ritualdev-lab/mcp-builder-kit audit ./src
```

### 7. 1-Click Packaging & Containerization
```bash
# Generate Dockerfile, Claude Desktop config, Cursor config, and mcp.json registry manifest
npx @ritualdev-lab/mcp-builder-kit package ./my-server --lang typescript --port 8080 --env "OPENAI_API_KEY,DB_HOST"
```

### 8. Add Built-In Monetization & Paywalls (`@ritualdev-lab/mcp-monetize`)
```bash
# Scaffold an MCP server pre-wired with Dodo Payments / Stripe usage metering & license keys
npx @ritualdev-lab/mcp-builder-kit init my-paid-mcp --monetize dodo
```
Then list & boost your finished server to thousands of AI engineers on **[MCPShelf](https://mcp.ritualdev.in/boost.html)**.

---

## ⚙️ Configuration & CLI Commands & Options

```text
Commands:
  init [name]              Scaffolds a new MCP server project (interactive wizard if omitted; use --force to overwrite)
  add-tool <name>          Generates typed MCP tool code and JSON schema snippet
  from-openapi <path>      Converts OpenAPI / Swagger specs into executable MCP tools with real HTTP client requests
  inspect <command>        Connects headless inspector to verify MCP JSON-RPC protocol conformance (--ci)
  deploy                   Generates serverless Cloudflare Workers or Cloud Run container deployment
  ui                       Launches lightweight local Visual Inspector Web UI & live testing studio
  demo                     Runs zero-config OpenAPI-to-MCP sample benchmark with next-step guide
  benchmark                Runs OpenAPI conversion benchmark (--sample, --markdown, --iterations)
  audit [dir]              Runs AgentShield Zero-Leak security audit on MCP server source code
  package [dir]            Generates Dockerfile, client configs (Claude/Cursor) & registry manifest
  packs [list|install]     Browse or install enterprise connector packs (Postgres, K8s, Stripe)
  badge <server-name>      Generates cryptographically verified AgentShield badge & checkout URL
  spotlight <server-name>  Generates DevShelf Featured Spotlight placement and Dodo checkout link
  turnkey [tier]           Initiates B2B turnkey custom MCP server development inquiry & deposit link
  grants [id]              Browse foundation ecosystem grants ($1k-$25k) and generate grant pitch
  bounties                 Browse funded open-source bounties with Polar.sh rewards
```

---

## 🧩 Programmatic SDK

```typescript
import {
  McpProjectScaffolder,
  McpCodeGenerator,
  OpenApiToMcpConverter,
  McpServerInspector,
  AgentShieldMcpAuditor,
  McpServerPackager,
} from "@ritualdev-lab/mcp-builder-kit";

// 1. Scaffold a project
const result = McpProjectScaffolder.scaffold({
  projectName: "sqlite-explorer",
  targetDir: "./servers/sqlite-explorer",
  language: "typescript",
  transport: "stdio",
  description: "SQLite database explorer MCP server",
});

// 2. Generate tool code dynamically
const toolCode = McpCodeGenerator.generateTypeScriptTool({
  name: "execute_query",
  description: "Runs a read-only SQL query on the database",
  parameters: [{ name: "sql", type: "string", required: true, description: "SQL query statement" }],
});

// 3. Convert an OpenAPI spec
const mcpTools = OpenApiToMcpConverter.convert({
  spec: mySwaggerJson,
  language: "typescript",
});

// 4. Headless Conformance Inspector
const inspector = new McpServerInspector({
  command: "node",
  args: ["./dist/index.js"],
});
const report = await inspector.inspect();
console.log(`Discovered ${report.discoveredTools.length} tools, latency: ${report.latencyMs}ms`);

// 5. AgentShield Pre-Flight Security Audit
const audit = AgentShieldMcpAuditor.auditDirectory("./src");
console.log(`Security Score: ${audit.score}/100, isSecure: ${audit.isSecure}`);

// 6. 1-Click Packaging & Dockerization
const pkg = McpServerPackager.package({
  serverName: "sqlite-explorer",
  targetDir: "./servers/sqlite-explorer",
  language: "typescript",
  port: 8080,
});
console.log(`Generated artifacts: ${pkg.writtenFiles.join(", ")}`);
```

---

## 💎 Enterprise Connectors & Ecosystem Services

`mcp-builder-kit` is open-source under Apache-2.0, with enterprise extensions, verified security certifications, and custom development available for production teams:

- **Enterprise Tool Packs ($49/pack)**: Production-hardened tool templates for Postgres, Kubernetes, Snowflake, and AWS with connection pooling and parameter sanitization (`npx @ritualdev-lab/mcp-builder-kit packs`).
- **Verified Server Certification & Spotlight ($79/server)**: Cryptographic AgentShield zero-leak audit badge verified against repository commits, bundled with DevShelf directory showcase (`npx @ritualdev-lab/mcp-builder-kit badge <name>`).
- **Turnkey B2B Engineering (From $1,750/project)**: Bespoke production MCP server engineering, private VPC networking, and SLA guarantees (`npx @ritualdev-lab/mcp-builder-kit turnkey starter`).
- **Ecosystem Grants & Bounties**: Connect to open-source foundation grant programs you can apply to ($1k–$25k) and funded developer bounties (`npx @ritualdev-lab/mcp-builder-kit grants`, `npx @ritualdev-lab/mcp-builder-kit bounties`).

👉 **Explore full feature matrices and self-serve checkout at [mcp.ritualdev.in](https://mcp.ritualdev.in)**

---

## 👥 Team & Contributors

MCP Builder Kit is initiated and maintained by the team at [RitualDev Lab](https://github.com/RitualDev-Lab) and expanded by the open-source MCP community.

### 🛡️ Core Team & Direct Access Admins

<table align="center">
  <tr>
    <td align="center" width="180">
      <a href="https://github.com/divyanshujethi">
        <img src="https://github.com/divyanshujethi.png" width="80" style="border-radius: 50%;" alt="Divyanshu Jethi"/><br />
        <sub><b>Divyanshu Jethi</b></sub>
      </a><br />
      <sub>🚀 Founder &amp; Lead</sub><br />
      <sub>🔑 <b>Direct Access Admin</b></sub>
    </td>
    <td align="center" width="180">
      <a href="https://github.com/Sakshisharma1616">
        <img src="https://github.com/Sakshisharma1616.png" width="80" style="border-radius: 50%;" alt="Sakshi Sharma"/><br />
        <sub><b>Sakshi Sharma</b></sub>
      </a><br />
      <sub>🎨 Core Maintainer &amp; Product</sub><br />
      <sub>🔑 <b>Direct Access Admin</b></sub>
    </td>
    <td align="center" width="180">
      <a href="https://github.com/Ritual-Dev-Git">
        <img src="https://github.com/Ritual-Dev-Git.png" width="80" style="border-radius: 50%;" alt="RitualDev"/><br />
        <sub><b>RitualDev</b></sub>
      </a><br />
      <sub>⚙️ Core Maintainer &amp; Infra</sub><br />
      <sub>🔑 <b>Direct Access Admin</b></sub>
    </td>
    <td align="center" width="180">
      <a href="https://github.com/Divyanshu-hub-dotcom">
        <img src="https://github.com/Divyanshu-hub-dotcom.png" width="80" style="border-radius: 50%;" alt="Divyanshu-hub-dotcom"/><br />
        <sub><b>Divyanshu-hub-dotcom</b></sub>
      </a><br />
      <sub>🛠️ Core Member</sub>
    </td>
    <td align="center" width="180">
      <a href="https://github.com/ayushxx01">
        <img src="https://github.com/ayushxx01.png" width="80" style="border-radius: 50%;" alt="Ayush"/><br />
        <sub><b>Ayush</b></sub>
      </a><br />
      <sub>🛡️ Core Maintainer &amp; Triage</sub>
    </td>
  </tr>
</table>

### 🌟 Community Contributors & Builders

<p align="center">
  <a href="https://github.com/RitualDev-Lab/mcp-builder-kit/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=RitualDev-Lab/mcp-builder-kit" alt="MCP Builder Kit Contributors" />
  </a>
</p>

<p align="center">
  Huge thanks to all our open-source <a href="https://github.com/RitualDev-Lab/mcp-builder-kit/graphs/contributors">Contributors</a>! We warmly welcome issues, feedback, and pull requests.
</p>

```text
Apache-2.0 License © 2026 RitualDev Lab
```

---

## 💖 Sponsor & Support via Dodo Payments

mcp-builder-kit is 100% open-source and Apache-2.0 licensed. Your sponsorship directly finances our MCP server scaffolding templates, automated CI test matrix, and OpenAPI codegen integration.

<div align="center">

[![Sponsor on Dodo Payments](https://img.shields.io/badge/Sponsor_via_Dodo-Payments-8b5cf6?style=for-the-badge&logo=shield&logoColor=white)](https://checkout.dodopayments.com/buy/pdt_0NpjONGugY5QkrFDUaPva)
[![Interactive Donation Portal](https://img.shields.io/badge/Donation_Portal-Cards%20%7C%20UPI%20%7C%20Apple%20Pay-ff5964?style=for-the-badge&logo=heart&logoColor=white)](https://ritualdev.in/donate)
[![GitHub Sponsors](https://img.shields.io/badge/GitHub_Sponsors-RitualDev--Lab-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/RitualDev-Lab)

<br/>

[**⚡ 1-Click Dodo Payments Checkout**](https://checkout.dodopayments.com/buy/pdt_0NpjONGugY5QkrFDUaPva) &nbsp;•&nbsp; [**🎁 Interactive Donation Form (USD & INR UPI)**](https://ritualdev.in/donate) &nbsp;•&nbsp; [**❤️ GitHub Sponsors**](https://github.com/sponsors/RitualDev-Lab)

<sub>🔒 *Zero physical shipping required. Powered by Dodo Payments (Merchant of Record) with instant tax invoice and global payment methods (Cards, UPI, Apple Pay).*</sub>

</div>

---

## 🛡️ Community & Governance
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Contributing Guidelines](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)
- [Accessibility Statement](ACCESSIBILITY.md)
- [License](LICENSE)
