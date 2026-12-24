import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { McpCodeGenerator } from "./generator.js";
import type {
  McpAppliedFix,
  McpAuditFixResult,
  McpSecurityAuditReport,
  SecurityFinding,
  ToolDefinition,
} from "./types.js";

/**
 * Built-in Secret Detection and High-Risk Pattern Signatures (Powered by AgentShield engine rules)
 */
interface PatternRule {
  id: string;
  type: SecurityFinding["type"];
  severity: SecurityFinding["severity"];
  regex: RegExp;
  description: string;
  remediation: string;
}

const SECURITY_RULES: PatternRule[] = [
  // 1. Hardcoded Secrets (AgentShield Secret Taxonomy)
  {
    id: "SEC-001",
    type: "hardcoded_secret",
    severity: "critical",
    regex:
      /(?:sk-[a-zA-Z0-9_-]{20,}|sk-ant-[a-zA-Z0-9_-]{20,}|AIzaSy[a-zA-Z0-9_-]{33}|ghp_[a-zA-Z0-9]{36}|github_pat_[a-zA-Z0-9_]{82})/,
    description: "Detected hardcoded AI or Cloud API key in MCP server source code",
    remediation: "Read credentials from process.env or secret manager instead of source code",
  },
  {
    id: "SEC-002",
    type: "hardcoded_secret",
    severity: "critical",
    regex: /(?:-----BEGIN (?:RSA |EC )?PRIVATE KEY-----)/,
    description: "Detected embedded cryptographic private key block",
    remediation:
      "Load private keys dynamically from secure file path or vault environment variables",
  },
  {
    id: "SEC-003",
    type: "hardcoded_secret",
    severity: "high",
    regex: /(?:AKIA[0-9A-Z]{16})/,
    description: "Detected hardcoded AWS Access Key ID",
    remediation: "Use AWS IAM roles or environment variables (AWS_ACCESS_KEY_ID)",
  },
  // 2. Command Injection & Arbitrary Execution Vulnerabilities
  {
    id: "SEC-004",
    type: "command_injection",
    severity: "critical",
    regex:
      /(?:exec\s*\(\s*`[^`]*\${|execSync\s*\(\s*`[^`]*\${|spawn\s*\([^,]+,\s*\{[^}]*shell:\s*true)/,
    description:
      "Potentially unsafe command execution with unsanitized template interpolation or shell: true",
    remediation:
      "Pass arguments as an array to spawn() without shell: true, or use AgentCommandSandbox",
  },
  {
    id: "SEC-005",
    type: "command_injection",
    severity: "high",
    regex: /(?:os\.system\s*\(|subprocess\.call\s*\([^,]+,\s*shell\s*=\s*True)/,
    description: "Unsafe shell invocation in Python MCP tool (command injection hazard)",
    remediation: "Use subprocess.run(['cmd', arg], shell=False) with tokenized arguments",
  },
  // 3. Path Traversal & Filesystem Escapes
  {
    id: "SEC-006",
    type: "path_traversal",
    severity: "high",
    regex: /(?:readFileSync\s*\(\s*`[^`]*\${|fs\.promises\.readFile\s*\(\s*`[^`]*\${)/,
    description: "Dynamic file read with direct template string (risk of ../ directory traversal)",
    remediation:
      "Validate path against an allowed base directory using path.resolve() and path.relative()",
  },
  // 4. Insecure HTTP / Open SSE Bindings
  {
    id: "SEC-007",
    type: "insecure_transport",
    severity: "medium",
    regex:
      /(?:http:\/\/localhost:\d+|http:\/\/0\.0\.0\.0:\d+|listen\s*\(\s*\d+\s*,\s*["']0\.0\.0\.0["'])/,
    description: "MCP Server listens on 0.0.0.0 or unencrypted plaintext HTTP transport",
    remediation:
      "Bind to 127.0.0.1 for local communication or terminate TLS/HTTPS for remote agents",
  },
];

/**
 * AgentShield Security Auditor & Pre-Flight Linter for MCP Servers
 */
// biome-ignore lint/complexity/noStaticOnlyClass: Security audit utility class
export class AgentShieldMcpAuditor {
  public static auditDirectory(targetDir: string): McpSecurityAuditReport {
    const findings: SecurityFinding[] = [];
    const files = AgentShieldMcpAuditor.getFilesToScan(targetDir);

    for (const file of files) {
      try {
        const content = readFileSync(file, "utf8");
        const lines = content.split("\n");
        const relPath = relative(targetDir, file);

        for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
          const line = lines[lineIdx];

          for (const rule of SECURITY_RULES) {
            const match = line.match(rule.regex);
            if (match) {
              findings.push({
                id: rule.id,
                type: rule.type,
                severity: rule.severity,
                file: relPath.replace(/\\/g, "/"),
                line: lineIdx + 1,
                snippet: line.trim().slice(0, 80),
                description: rule.description,
                remediation: rule.remediation,
              });
            }
          }

          // Shannon Entropy Analysis: Adaptive entropy threshold for API keys and tokens
          // Pure hex strings (0-9, a-f) top out at 4.0 bits -> threshold 3.2 bits (min length 16)
          // Base64/alphanumeric strings -> threshold >= 4.4 bits (min length 20)
          const tokenMatches = line.match(/(?:['"`])([a-zA-Z0-9+/=_-]{16,120})(?:['"`])/g);
          if (tokenMatches) {
            for (const t of tokenMatches) {
              const rawStr = t.slice(1, -1);
              if (
                rawStr.startsWith("http://") ||
                rawStr.startsWith("https://") ||
                rawStr.includes(" ")
              ) {
                continue;
              }
              const isPureHex = /^[0-9a-fA-F]+$/.test(rawStr);
              const entropy = AgentShieldMcpAuditor.calculateEntropy(rawStr);
              const isSecret = isPureHex
                ? rawStr.length >= 16 && entropy >= 3.2
                : rawStr.length >= 20 && entropy >= 4.4;

              if (isSecret) {
                const alreadyCaptured = findings.some(
                  (f) => f.file === relPath.replace(/\\/g, "/") && f.line === lineIdx + 1,
                );
                if (!alreadyCaptured) {
                  findings.push({
                    id: "SEC-ENT-001",
                    type: "hardcoded_secret",
                    severity: "high",
                    file: relPath.replace(/\\/g, "/"),
                    line: lineIdx + 1,
                    snippet: line.trim().slice(0, 80),
                    description: `High-entropy secret token detected (Shannon Entropy: ${entropy.toFixed(2)}${isPureHex ? " [hex]" : ""})`,
                    remediation:
                      "Move high-entropy API key or token to process.env or a secret vault",
                  });
                }
              }
            }
          }
        }
      } catch {
        // Skip unreadable files or binary assets
      }
    }

    const summary = {
      critical: findings.filter((f) => f.severity === "critical").length,
      high: findings.filter((f) => f.severity === "high").length,
      medium: findings.filter((f) => f.severity === "medium").length,
      low: findings.filter((f) => f.severity === "low").length,
    };

    // Calculate score out of 100
    const deductions =
      summary.critical * 30 + summary.high * 15 + summary.medium * 8 + summary.low * 2;
    const score = Math.max(0, 100 - deductions);
    // Zero-Leak certification strictly requires 0 critical, 0 high, and 0 medium security violations
    const isSecure = summary.critical === 0 && summary.high === 0 && summary.medium === 0;

    return {
      targetDir,
      scannedFilesCount: files.length,
      findings,
      score,
      isSecure,
      summary,
    };
  }

  /**
   * Scans a single in-memory source code string for hardcoded secrets,
   * command injections, and unsafe patterns before writing to disk.
   */
  public static auditSourceCode(content: string, filename = "server.ts"): SecurityFinding[] {
    const findings: SecurityFinding[] = [];
    const lines = content.split("\n");

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const line = lines[lineIdx];

      for (const rule of SECURITY_RULES) {
        const match = line.match(rule.regex);
        if (match) {
          findings.push({
            id: rule.id,
            type: rule.type,
            severity: rule.severity,
            file: filename,
            line: lineIdx + 1,
            snippet: line.trim().slice(0, 80),
            description: rule.description,
            remediation: rule.remediation,
          });
        }
      }

      // Shannon Entropy Analysis
      const tokenMatches = line.match(/(?:['"`])([a-zA-Z0-9+/=_-]{16,120})(?:['"`])/g);
      if (tokenMatches) {
        for (const t of tokenMatches) {
          const rawStr = t.slice(1, -1);
          if (
            rawStr.startsWith("http://") ||
            rawStr.startsWith("https://") ||
            rawStr.includes(" ")
          ) {
            continue;
          }
          const isPureHex = /^[0-9a-fA-F]+$/.test(rawStr);
          const entropy = AgentShieldMcpAuditor.calculateEntropy(rawStr);
          const isSecret = isPureHex
            ? rawStr.length >= 16 && entropy >= 3.2
            : rawStr.length >= 20 && entropy >= 4.4;

          if (isSecret) {
            const alreadyCaptured = findings.some(
              (f) => f.file === filename && f.line === lineIdx + 1,
            );
            if (!alreadyCaptured) {
              findings.push({
                id: "SEC-ENT-001",
                type: "hardcoded_secret",
                severity: "high",
                file: filename,
                line: lineIdx + 1,
                snippet: line.trim().slice(0, 80),
                description: `High-entropy secret token detected (Shannon Entropy: ${entropy.toFixed(2)}${isPureHex ? " [hex]" : ""})`,
                remediation: "Move high-entropy API key or token to process.env or a secret vault",
              });
            }
          }
        }
      }
    }
    return findings;
  }

  /**
   * Audits a newly generated ToolDefinition before packaging or scaffolding
   */
  public static auditTool(
    tool: ToolDefinition,
    language: "typescript" | "python" = "typescript",
  ): McpSecurityAuditReport {
    const code =
      language === "typescript"
        ? McpCodeGenerator.generateTypeScriptTool(tool)
        : McpCodeGenerator.generatePythonTool(tool);

    const filename = `${tool.name}.${language === "typescript" ? "ts" : "py"}`;
    const findings = AgentShieldMcpAuditor.auditSourceCode(code, filename);
    const summary = {
      critical: findings.filter((f) => f.severity === "critical").length,
      high: findings.filter((f) => f.severity === "high").length,
      medium: findings.filter((f) => f.severity === "medium").length,
      low: findings.filter((f) => f.severity === "low").length,
    };
    const deductions =
      summary.critical * 30 + summary.high * 15 + summary.medium * 8 + summary.low * 2;
    const score = Math.max(0, 100 - deductions);
    const isSecure = summary.critical === 0 && summary.high === 0 && summary.medium === 0;

    return {
      targetDir: `tool:${tool.name}`,
      scannedFilesCount: 1,
      findings,
      score,
      isSecure,
      summary,
    };
  }

  /**
   * Automated Security Pre-Flight Check
   */
  public static runPreflight(
    targetDir: string,
    options: { failOnCritical?: boolean } = {},
  ): McpSecurityAuditReport {
    const report = AgentShieldMcpAuditor.auditDirectory(targetDir);
    if (options.failOnCritical && report.summary.critical > 0) {
      throw new Error(
        `AgentShield Security Pre-Flight Failed: Found ${report.summary.critical} critical security vulnerabilities in ${targetDir}`,
      );
    }
    return report;
  }

  /**
   * Generates production AgentShield Zero-Leak parameter sanitizer middleware for MCP tools
   */
  public static generateSanitizerMiddleware(
    language: "typescript" | "python" = "typescript",
  ): string {
    if (language === "typescript") {
      return `
/**
 * AgentShield Zero-Leak Parameter & Path Sanitizer Middleware
 */
import { resolve, normalize, isAbsolute } from "node:path";

export function sanitizeMcpParam<T>(param: T, options?: { allowAbsolute?: boolean; baseDir?: string }): T {
  if (typeof param === "string") {
    // 1. Check for command chaining and shell evaluation hazards
    if (/(?:[;&|$\`><]|\\b(?:sh|bash|zsh|powershell|cmd)\\b)/i.test(param)) {
      throw new Error("Security Violation: Unsafe shell meta-characters detected in MCP tool arguments");
    }
    // 2. Prevent path traversal escapes
    if (/(?:\\.\\.[\\/\\\\]|%2e%2e|\\.\\.%2f|%2e%2e%2f)/i.test(param)) {
      throw new Error("Security Violation: Path traversal escape sequence blocked by AgentShield");
    }
    // 3. Prevent unvalidated absolute paths when restricted to baseDir
    if (options?.baseDir) {
      const resolved = resolve(options.baseDir, param);
      if (!resolved.startsWith(normalize(options.baseDir))) {
        throw new Error("Security Violation: Path escapes designated MCP sandbox root directory");
      }
    } else if (options?.allowAbsolute === false && isAbsolute(param)) {
      throw new Error("Security Violation: Absolute file paths are disabled in this MCP tool");
    }
  }
  return param;
}
`.trim();
    }

    return `
# AgentShield Zero-Leak Parameter & Path Sanitizer Middleware
import os
import re

def sanitize_mcp_param(param, allow_absolute=True, base_dir=None):
    if isinstance(param, str):
        if re.search(r"(?:[;&|$\`><]|\\b(?:sh|bash|zsh|powershell|cmd)\\b)", param, re.IGNORECASE):
            raise ValueError("Security Violation: Unsafe shell execution characters detected in MCP parameter")
        if re.search(r"(?:\\.\\.[\\/\\\\]|%2e%2e|\\.\\.%2f|%2e%2e%2f)", param, re.IGNORECASE):
            raise ValueError("Security Violation: Path traversal escape sequence blocked by AgentShield")
        if base_dir:
            resolved = os.path.abspath(os.path.join(base_dir, param))
            if not resolved.startswith(os.path.abspath(base_dir)):
                raise ValueError("Security Violation: Path escapes designated MCP sandbox root directory")
        elif not allow_absolute and os.path.isabs(param):
            raise ValueError("Security Violation: Absolute file paths are disabled in this MCP tool")
    return param
`.trim();
  }

  private static getFilesToScan(dir: string): string[] {
    const results: string[] = [];
    if (!existsSync(dir)) return results;

    const ignoreDirs = new Set(["node_modules", "dist", ".git", ".venv", "venv", ".pytest_cache"]);

    function walk(current: string): void {
      const entries = readdirSync(current);
      for (const entry of entries) {
        if (ignoreDirs.has(entry)) continue;
        const fullPath = join(current, entry);
        const stat = statSync(fullPath);

        if (stat.isDirectory()) {
          walk(fullPath);
        } else if (
          entry.endsWith(".ts") ||
          entry.endsWith(".js") ||
          entry.endsWith(".py") ||
          entry.endsWith(".json") ||
          entry.endsWith(".env")
        ) {
          results.push(fullPath);
        }
      }
    }

    walk(dir);
    return results;
  }

  /**
   * Calculates the Shannon Entropy (bits per character) of a string to detect high-entropy keys
   */
  public static calculateEntropy(str: string): number {
    if (!str || str.length === 0) return 0;
    const freqs: Record<string, number> = {};
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      freqs[ch] = (freqs[ch] || 0) + 1;
    }
    let entropy = 0;
    const len = str.length;
    for (const ch of Object.keys(freqs)) {
      const p = freqs[ch] / len;
      entropy -= p * Math.log2(p);
    }
    return entropy;
  }

  /**
   * Automatically fixes detected secret leaks, unsafe command/path calls, insecure bindings,
   * and missing AgentShield redaction middleware inside an MCP server directory.
   */
  public static fixDirectory(
    targetDir: string,
    options: { dryRun?: boolean } = {},
  ): McpAuditFixResult {
    const resolvedDir = resolve(targetDir);
    const dryRun = Boolean(options.dryRun);
    const beforeReport = AgentShieldMcpAuditor.auditDirectory(resolvedDir);
    const filesModifiedSet = new Set<string>();
    const fixesApplied: McpAppliedFix[] = [];
    const scannedFiles = AgentShieldMcpAuditor.getFilesToScan(resolvedDir);

    let needsTsMiddlewareFile = false;
    let middlewareWrittenPath: string | null = null;

    for (const file of scannedFiles) {
      let content: string;
      try {
        content = readFileSync(file, "utf8");
      } catch {
        continue;
      }

      const relPath = relative(resolvedDir, file).replace(/\\/g, "/");
      const original = content;
      const isPy = file.endsWith(".py");
      const isJsOrTs = file.endsWith(".ts") || file.endsWith(".js");
      const isEnv = file.endsWith(".env");
      const isJson = file.endsWith(".json");

      // 1. Replace hardcoded API keys / secrets / private keys / high-entropy tokens
      const lines = content.split("\n");
      let fileUsesSanitizer = false;

      for (let i = 0; i < lines.length; i++) {
        let line = lines[i];

        // PEM private key blocks
        if (/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/.test(line)) {
          const updated = isPy
            ? line.replace(/(["'`])[^"'`]*-----BEGIN[^"'`]*\1/g, 'os.environ.get("MCP_PRIVATE_KEY", "")')
            : isJsOrTs
              ? line.replace(/(["'`])[^"'`]*-----BEGIN[^"'`]*\1/g, '(process.env.MCP_PRIVATE_KEY || "")')
              : line.replace(/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/g, "REDACTED_PRIVATE_KEY");
          if (updated !== line) {
            line = updated;
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-002",
              action: "Replaced embedded private key literal with environment variable lookup",
            });
          }
        }

        // Known API keys + high-entropy string tokens
        const literalRx = /(["'`])([a-zA-Z0-9+/=_-]{16,160})\1/g;
        line = line.replace(literalRx, (fullMatch, _quote: string, inner: string) => {
          if (
            inner.startsWith("http://") ||
            inner.startsWith("https://") ||
            inner.includes(" ") ||
            inner === "REPLACE_WITH_SECRET"
          ) {
            return fullMatch;
          }
          const matchesKnown =
            /(?:sk-[a-zA-Z0-9_-]{20,}|sk-ant-[a-zA-Z0-9_-]{20,}|AIzaSy[a-zA-Z0-9_-]{33}|ghp_[a-zA-Z0-9]{36}|github_pat_[a-zA-Z0-9_]{82}|AKIA[0-9A-Z]{16})/.test(
              inner,
            );
          const isPureHex = /^[0-9a-fA-F]+$/.test(inner);
          const entropy = AgentShieldMcpAuditor.calculateEntropy(inner);
          const isHighEntropy = isPureHex
            ? inner.length >= 16 && entropy >= 3.2
            : inner.length >= 20 && entropy >= 4.4;

          if (!matchesKnown && !isHighEntropy) {
            return fullMatch;
          }

          const varMatch = line.match(/\b([A-Z][A-Z0-9_]{2,})\s*[:=]/);
          const envName = varMatch ? varMatch[1] : "MCP_API_KEY";
          fixesApplied.push({
            file: relPath,
            findingId: matchesKnown ? "SEC-001" : "SEC-ENT-001",
            action: `Extracted hardcoded secret token into env var '${envName}'`,
          });

          if (isPy) return `os.environ.get("${envName}", "")`;
          if (isJson) return `"<SET_${envName}>"`;
          return `(process.env.${envName} || "")`;
        });

        if (isEnv) {
          const envSecretMatch = line.match(
            /^([A-Z0-9_]+)\s*=\s*(?:sk-[a-zA-Z0-9_-]{20,}|sk-ant-[a-zA-Z0-9_-]{20,}|AIzaSy[a-zA-Z0-9_-]{33}|ghp_[a-zA-Z0-9]{36}|github_pat_[a-zA-Z0-9_]{82}|AKIA[0-9A-Z]{16}|[A-Za-z0-9+/=_-]{24,})\s*$/,
          );
          if (envSecretMatch) {
            line = `${envSecretMatch[1]}=REPLACE_WITH_SECRET`;
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-001",
              action: `Redacted secret value for ${envSecretMatch[1]} in .env`,
            });
          }
        }

        // 2. Command injection fixes
        if (isJsOrTs) {
          if (/shell:\s*true/.test(line)) {
            line = line.replace(/shell:\s*true/g, "shell: false");
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-004",
              action: "Set spawn shell option to shell: false",
            });
          }
          if (/(?:execSync|exec)\s*\(\s*`[^`]*\$\{/.test(line)) {
            line = line.replace(
              /(execSync|exec)\s*\(\s*(`[^`]*\$\{[^`]*`)/g,
              (_m, fn: string, tpl: string) => `${fn}(sanitizeMcpParam(${tpl})`,
            );
            fileUsesSanitizer = true;
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-004",
              action: "Wrapped dynamic shell template in sanitizeMcpParam() guard",
            });
          }
          // 3. Path traversal fixes
          if (/(?:readFileSync|fs\.promises\.readFile)\s*\(\s*`[^`]*\$\{/.test(line)) {
            line = line.replace(
              /(readFileSync|fs\.promises\.readFile)\s*\(\s*(`[^`]*\$\{[^`]*`)/g,
              (_m, fn: string, tpl: string) => `${fn}(sanitizeMcpParam(${tpl})`,
            );
            fileUsesSanitizer = true;
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-006",
              action: "Wrapped dynamic file read path in sanitizeMcpParam() traversal guard",
            });
          }
          // 4. Insecure transport fixes
          if (/listen\s*\(\s*\d+\s*,\s*["']0\.0\.0\.0["']/.test(line)) {
            line = line.replace(/["']0\.0\.0\.0["']/g, '"127.0.0.1"');
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-007",
              action: "Restricted server bind host from 0.0.0.0 to 127.0.0.1",
            });
          }
          if (/http:\/\/0\.0\.0\.0:(\d+)/.test(line)) {
            line = line.replace(/http:\/\/0\.0\.0\.0:(\d+)/g, "https://127.0.0.1:$1");
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-007",
              action: "Upgraded insecure http://0.0.0.0 binding reference",
            });
          }
          if (/http:\/\/localhost:(\d+)/.test(line)) {
            line = line.replace(/http:\/\/localhost:(\d+)/g, "https://localhost:$1");
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-007",
              action: "Upgraded plaintext http://localhost URL to https://localhost",
            });
          }
        }

        if (isPy) {
          if (/subprocess\.call\s*\([^)]*shell\s*=\s*True/.test(line)) {
            line = line.replace(/shell\s*=\s*True/g, "shell=False");
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-005",
              action: "Set subprocess shell=False",
            });
          }
          if (/os\.system\s*\(([^)]+)\)/.test(line)) {
            line = line.replace(
              /os\.system\s*\(([^)]+)\)/g,
              "subprocess.run(str($1).split(), shell=False, check=True)",
            );
            fixesApplied.push({
              file: relPath,
              findingId: "SEC-005",
              action: "Replaced unsafe os.system() call with subprocess.run(..., shell=False)",
            });
          }
        }

        lines[i] = line;
      }

      content = lines.join("\n");

      // Inject missing imports in Python when os.environ or subprocess was introduced
      if (isPy && content.includes("os.environ.get(") && !/^\s*import os\b/m.test(content)) {
        content = `import os\n${content}`;
      }
      if (isPy && content.includes("subprocess.run(") && !/^\s*import subprocess\b/m.test(content)) {
        content = `import subprocess\n${content}`;
      }

      // Inject missing AgentShield redaction wrapper on TS MCP servers handling CallToolRequestSchema
      if (
        file.endsWith(".ts") &&
        content.includes("CallToolRequestSchema") &&
        !content.includes("withAgentShieldRedaction") &&
        !content.includes("redactSecrets")
      ) {
        const middlewareDir = dirname(file);
        const relMiddlewareImport = "./agentshield-middleware.js";
        needsTsMiddlewareFile = true;
        middlewareWrittenPath = join(middlewareDir, "agentshield-middleware.ts");

        if (!content.includes(relMiddlewareImport)) {
          const importStmt = fileUsesSanitizer
            ? `import { sanitizeMcpParam, withAgentShieldRedaction } from "${relMiddlewareImport}";\n`
            : `import { withAgentShieldRedaction } from "${relMiddlewareImport}";\n`;
          content = importStmt + content;
        }
        content = content.replace(
          /setRequestHandler\(\s*CallToolRequestSchema\s*,\s*([A-Za-z0-9_$.]+)\s*\)/g,
          "setRequestHandler(CallToolRequestSchema, withAgentShieldRedaction($1))",
        );
        fixesApplied.push({
          file: relPath,
          action: "Wrapped CallToolRequestSchema handler with AgentShield redaction middleware",
        });
      } else if (fileUsesSanitizer && file.endsWith(".ts")) {
        const middlewareDir = dirname(file);
        const relMiddlewareImport = "./agentshield-middleware.js";
        needsTsMiddlewareFile = true;
        middlewareWrittenPath = middlewareWrittenPath || join(middlewareDir, "agentshield-middleware.ts");
        if (!content.includes(relMiddlewareImport)) {
          content = `import { sanitizeMcpParam } from "${relMiddlewareImport}";\n${content}`;
        }
      }

      if (content !== original) {
        filesModifiedSet.add(relPath);
        if (!dryRun) {
          writeFileSync(file, content, "utf8");
        }
      }
    }

    if (needsTsMiddlewareFile && middlewareWrittenPath && !existsSync(middlewareWrittenPath)) {
      const fullMiddleware = `${AgentShieldMcpAuditor.generateSanitizerMiddleware("typescript")}

const REDACT_PATTERNS = [
  /\\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,160}\\b/g,
  /\\bsk-ant-(?:api03|admin01)-[A-Za-z0-9_-]{20,120}\\b/g,
  /\\b(?:AKIA|ASIA|AIDA|AROA)[0-9A-Z]{16}\\b/g,
  /\\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,64}\\b/g,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
];

export function redactSecrets(input: string): string {
  let out = input;
  for (const rx of REDACT_PATTERNS) {
    out = out.replace(rx, "[AGENTSHIELD_REDACTED]");
  }
  return out;
}

export function withAgentShieldRedaction<TReq, TRes extends { content?: Array<{ type: string; text?: string }> }>(
  handler: (req: TReq) => Promise<TRes>,
): (req: TReq) => Promise<TRes> {
  return async (req: TReq) => {
    const res = await handler(req);
    if (!Array.isArray(res?.content)) return res;
    return {
      ...res,
      content: res.content.map((block) =>
        block.type === "text" && typeof block.text === "string"
          ? { ...block, text: redactSecrets(block.text) }
          : block,
      ),
    };
  };
}
`;
      const relMw = relative(resolvedDir, middlewareWrittenPath).replace(/\\/g, "/");
      filesModifiedSet.add(relMw);
      fixesApplied.push({
        file: relMw,
        action: "Generated src/agentshield-middleware.ts (sanitizeMcpParam + withAgentShieldRedaction)",
      });
      if (!dryRun) {
        writeFileSync(middlewareWrittenPath, fullMiddleware, "utf8");
      }
    }

    // Ensure .gitignore excludes .env when secrets or .env exist
    const hasSecretFixes = fixesApplied.some(
      (f) => f.findingId === "SEC-001" || f.findingId === "SEC-ENT-001",
    );
    if (hasSecretFixes || existsSync(join(resolvedDir, ".env"))) {
      const gitignorePath = join(resolvedDir, ".gitignore");
      const existingIgnore = existsSync(gitignorePath) ? readFileSync(gitignorePath, "utf8") : "";
      const ignoreLines = new Set(existingIgnore.split(/\r?\n/).map((l) => l.trim()));
      const additions: string[] = [];
      if (!ignoreLines.has(".env")) additions.push(".env");
      if (!ignoreLines.has(".env.*")) additions.push(".env.*");
      if (additions.length > 0) {
        const nextIgnore = `${existingIgnore.trimEnd()}\n${additions.join("\n")}\n`.replace(/^\n/, "");
        filesModifiedSet.add(".gitignore");
        fixesApplied.push({
          file: ".gitignore",
          action: `Added ${additions.join(", ")} to .gitignore`,
        });
        if (!dryRun) {
          writeFileSync(gitignorePath, nextIgnore, "utf8");
        }
      }
    }

    const afterReport = dryRun ? beforeReport : AgentShieldMcpAuditor.auditDirectory(resolvedDir);
    return {
      targetDir: resolvedDir,
      dryRun,
      filesModified: Array.from(filesModifiedSet),
      fixesApplied,
      beforeReport,
      afterReport,
    };
  }
}
