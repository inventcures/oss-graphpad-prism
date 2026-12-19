// Zero-dependency pure-ESM MCP server (newline-delimited JSON-RPC 2.0 over stdio).
// Strict framing: stdout receives ONLY valid JSON-RPC lines; logs go strictly to stderr.
import { TOOL_DEFINITIONS } from "../agent/schemas.js";
import { runAction, ActionError } from "../agent/actions.js";
import { RESOURCES, RESOURCE_TEMPLATES, readResource } from "./resources.js";
import { PROMPTS, getPrompt } from "./prompts.js";

export const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
export const DEFAULT_VERSION = "2025-06-18";

function ok(id, result) {
  return { jsonrpc: "2.0", id, result };
}
function rpcErr(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

export function createMcpHandler() {
  let negotiatedVersion = DEFAULT_VERSION;

  return async function handleMessage(msg) {
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
      return rpcErr(msg?.id, -32600, "Invalid JSON-RPC 2.0 request.");
    }
    const isNotification = msg.id === undefined;
    if (msg.method === "notifications/initialized" || msg.method === "notifications/cancelled") {
      return null;
    }
    if (isNotification) return null;

    const { id, method, params = {} } = msg;
    try {
      if (method === "initialize") {
        const reqVer = params.protocolVersion;
        negotiatedVersion = SUPPORTED_VERSIONS.includes(reqVer) ? reqVer : DEFAULT_VERSION;
        return ok(id, {
          protocolVersion: negotiatedVersion,
          capabilities: { tools: {}, resources: {}, prompts: {} },
          serverInfo: { name: "fieldglass-studio", version: "1.0.0" },
          instructions:
            "Fieldglass Studio is an offline, verified biostatistics and publication-figure engine (6 paradigms: Column/SuperPlot, XY 4PL/5PL, Grouped 2-Way ANOVA, Kaplan-Meier Survival, Contingency, ROC). Prefer passing outPath on SVG/code exports to conserve context tokens.",
        });
      }
      if (method === "ping") return ok(id, {});
      if (method === "tools/list") {
        const tools = TOOL_DEFINITIONS.map((t) =>
          negotiatedVersion >= "2025-03-26"
            ? t
            : { name: t.name, description: t.description, inputSchema: t.inputSchema },
        );
        return ok(id, { tools });
      }
      if (method === "tools/call") {
        const toolName = params.name;
        const toolArgs = params.arguments || {};
        if (!TOOL_DEFINITIONS.some((t) => t.name === toolName)) {
          return rpcErr(id, -32602, `Unknown tool: ${toolName}`);
        }
        try {
          const data = await runAction(toolName, toolArgs);
          const text = JSON.stringify(data);
          return ok(id, {
            content: [{ type: "text", text }],
            ...(negotiatedVersion >= "2025-06-18" ? { structuredContent: data } : {}),
            isError: false,
          });
        } catch (err) {
          const payload =
            err instanceof ActionError
              ? err.toPayload()
              : { code: "DOMAIN_ERROR", message: err.message, suggestion: "Check source schema and numeric fields." };
          return ok(id, {
            isError: true,
            content: [
              {
                type: "text",
                text: `Error [${payload.code}]: ${payload.message}${payload.suggestion ? ` Fix: ${payload.suggestion}` : ""}`,
              },
            ],
            ...(negotiatedVersion >= "2025-06-18" ? { structuredContent: payload } : {}),
          });
        }
      }
      if (method === "resources/list") return ok(id, { resources: RESOURCES });
      if (method === "resources/templates/list") return ok(id, { resourceTemplates: RESOURCE_TEMPLATES });
      if (method === "resources/read") {
        try {
          return ok(id, await readResource(params.uri));
        } catch (err) {
          return rpcErr(id, -32602, err.message);
        }
      }
      if (method === "prompts/list") return ok(id, { prompts: PROMPTS });
      if (method === "prompts/get") {
        try {
          return ok(id, getPrompt(params.name, params.arguments || {}));
        } catch (err) {
          return rpcErr(id, -32602, err.message);
        }
      }
      return rpcErr(id, -32601, `Method not found: ${method}`);
    } catch (err) {
      return rpcErr(id, -32603, err.message || "Internal server error.");
    }
  };
}

export function startStdioServer(
  handler = createMcpHandler(),
  { input = process.stdin, output = process.stdout, error = process.stderr } = {},
) {
  let buffer = "";
  let chain = Promise.resolve();

  const processLine = async (line) => {
    const trimmed = line.replace(/\r$/, "").trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      output.write(JSON.stringify(rpcErr(null, -32700, "Parse error: invalid JSON line.")) + "\n");
      return;
    }
    try {
      const resp = await handler(msg);
      if (resp !== null && resp !== undefined) {
        output.write(JSON.stringify(resp) + "\n");
      }
    } catch (err) {
      error.write(`[fieldglass-mcp] ${err.stack || err.message}\n`);
    }
  };

  input.setEncoding?.("utf8");
  input.on("data", (chunk) => {
    buffer += typeof chunk === "string" ? chunk : chunk.toString("utf8");
    let nlIdx;
    while ((nlIdx = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, nlIdx);
      buffer = buffer.slice(nlIdx + 1);
      chain = chain.then(() => processLine(line));
    }
  });
  input.on("end", () => {
    if (buffer.trim()) {
      const last = buffer;
      buffer = "";
      chain = chain.then(() => processLine(last));
    }
  });
  return { waitIdle: () => chain };
}
