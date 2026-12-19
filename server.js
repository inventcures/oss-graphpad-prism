// Zero-dependency Node.js HTTP server for Railway & self-hosted live playground deployment.
// Serves the interactive playground, offline standalone Fieldglass.html, static docs/examples,
// and read-only headless JSON endpoints (/health, /api/verify, POST /api/analyze).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runAction, ActionError } from "./src/agent/actions.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const MAX_BODY = 256 * 1024;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".mp4": "video/mp4",
  ".csv": "text/csv; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".zip": "application/zip",
  ".xml": "application/xml; charset=utf-8",
};

const ALLOWED_STATIC = new Set([
  "index.html",
  "playground.html",
  "explainer.html",
  "Fieldglass.html",
  "Fieldglass.zip",
  "app.js",
  "style.css",
  "llms.txt",
  "README.md",
  "GLOSSARY.md",
  "THIRD_PARTY.txt",
]);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let bytes = 0;
    req.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY) {
        rejectBody(new ActionError("PAYLOAD_TOO_LARGE", "Request body exceeds 256 KB limit."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        rejectBody(new ActionError("INVALID_JSON", "Request body must be valid JSON."));
      }
    });
    req.on("error", rejectBody);
  });
}

export function createAppServer() {
  return createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = decodeURIComponent(url.pathname);

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "content-type",
      });
      res.end();
      return;
    }

    if (pathname === "/health" && req.method === "GET") {
      return sendJson(res, 200, {
        status: "ok",
        name: "fieldglass-studio",
        version: "1.0.0",
        endpoints: ["/health", "/api/verify", "/api/analyze", "/Fieldglass.html", "/llms.txt"],
      });
    }

    if (pathname === "/api/verify" && req.method === "GET") {
      try {
        const result = await runAction("fieldglass_verify_math", {});
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, 500, { error: err.message });
      }
    }

    if (pathname === "/api/analyze" && req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        // Security: never allow arbitrary filesystem reads via HTTP API.
        if (body?.source?.path) {
          return sendJson(res, 400, {
            code: "PATH_DISALLOWED",
            error: "Server-side file paths are disabled on the HTTP API. Pass `source.example` or inline data.",
          });
        }
        const result = await runAction("fieldglass_analyze", body);
        return sendJson(res, 200, result);
      } catch (err) {
        const status = err instanceof ActionError && err.code === "PAYLOAD_TOO_LARGE" ? 413 : 400;
        return sendJson(res, status, err instanceof ActionError ? err.toPayload() : { error: err.message });
      }
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { "content-type": "text/plain; charset=utf-8" });
      res.end("Method Not Allowed");
      return;
    }

    const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const safeRel = normalize(rel).replace(/^(\.\.(\/|\\|$))+/, "");
    const isAllowed =
      ALLOWED_STATIC.has(safeRel) ||
      safeRel.startsWith("docs/") ||
      safeRel.startsWith("examples/");
    if (!isAllowed) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const fullPath = resolve(ROOT, safeRel);
    if (!fullPath.startsWith(ROOT)) {
      res.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }
    try {
      const info = await stat(fullPath);
      if (!info.isFile()) throw Error("Not a file");
      const mime = MIME[extname(fullPath).toLowerCase()] || "application/octet-stream";
      const range = req.headers.range;
      if (range && mime === "video/mp4") {
        const m = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (m) {
          const start = m[1] ? Number(m[1]) : 0;
          const end = m[2] ? Math.min(info.size - 1, Number(m[2])) : info.size - 1;
          const full = await readFile(fullPath);
          const slice = full.subarray(start, end + 1);
          res.writeHead(206, {
            "content-type": mime,
            "content-range": `bytes ${start}-${end}/${info.size}`,
            "accept-ranges": "bytes",
            "content-length": slice.length,
          });
          res.end(slice);
          return;
        }
      }
      const content = await readFile(fullPath);
      res.writeHead(200, {
        "content-type": mime,
        "content-length": content.length,
        "accept-ranges": mime === "video/mp4" ? "bytes" : "none",
        "cache-control": safeRel.endsWith(".html") ? "no-cache" : "public, max-age=300",
      });
      if (req.method === "HEAD") res.end();
      else res.end(content);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not Found");
    }
  });
}

// Start only when executed directly
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const port = Number(process.env.PORT || 4173);
  const server = createAppServer();
  server.listen(port, "0.0.0.0", () => {
    console.log(`Fieldglass Studio live on http://0.0.0.0:${port}`);
  });
}
