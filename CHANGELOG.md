# Changelog

All notable changes to **mcp-builder-kit** (`@ritualdev-lab/mcp-builder-kit`) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [1.2.7] - 2026-12-24

### Added
- `--with-monetize` (`@ritualdev-lab/mcp-monetize`) and `--with-devpulse` (`@ritualdev-lab/devpulse-js`) middleware wiring on `init` and `from-openapi` (including runnable project scaffolding when `--dir`/`--out` or middleware flags are supplied).
- `audit --fix` (`AgentShieldMcpAuditor.fixDirectory`) to automatically patch hardcoded secrets, insecure transport bindings, unsafe shell/path templates, and missing AgentShield redaction wrappers.
- `inspect --fuzz` (`McpServerInspector.fuzz` / `buildFuzzPayloads`) to generate schema-guided valid + boundary JSON payloads and execute real `tools/call` probes on every discovered tool.
- `deploy --execute` (`McpServerDeployer.executeDeployment`) to invoke the target deployment CLI and print live endpoint URLs plus copy-paste MCP client configuration.

## [1.2.4] - 2026-12-07

### Added
- `--monetize <dodo|stripe|polar>` paywall & metering middleware scaffolding (`Polar.sh`, `Dodo Payments`, `Stripe`).
- MCP Streamable HTTP transport scaffolding, `--with-agentshield` redaction middleware, and Enterprise RAG / K8s Ops / Financial Ledger kits.

### Security
- Resolved CodeQL polynomial ReDoS alerts and scoped SAST analysis cleanly.

## [1.2.3] - 2026-11-24

### Added
- TypeScript CLI scaffolding, Zod tool schema validation, stdio/SSE server templates, and testing helpers for Model Context Protocol (MCP) servers.
