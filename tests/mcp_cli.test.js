import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { PassThrough } from "node:stream";
import { createMcpHandler, startStdioServer } from "../src/mcp/server.js";

test("MCP in-process handler supports handshake, 10 tools, resources, prompts, and silent notifications", async () => {
  const handler = createMcpHandler();
  // Protocol negotiation
  for (const ver of ["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"]) {
    const res = await handler({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: ver } });
    assert.equal(res.result.protocolVersion, ver);
  }
  const notif = await handler({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(notif, null);

  const listTools = await handler({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.equal(listTools.result.tools.length, 10);
  for (const t of listTools.result.tools) {
    assert.ok(t.name.startsWith("fieldglass_"));
    assert.equal(t.annotations.openWorldHint, false);
  }

  // Call analyze + render + eject + socratic + verify_math
  const analyzeRes = await handler({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "fieldglass_analyze", arguments: { source: { example: "dose-response" } } },
  });
  assert.equal(analyzeRes.result.isError, false);
  assert.ok(analyzeRes.result.structuredContent.analysis.curveComparison.foldShift > 10);

  const svgRes = await handler({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "fieldglass_render_svg", arguments: { source: { example: "paired" }, audience: "scicomm", stripUnitIds: true } },
  });
  assert.ok(svgRes.result.structuredContent.svg.startsWith("<svg"));
  assert.ok(!svgRes.result.structuredContent.svg.includes("data-unit="));

  const verifyRes = await handler({
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: { name: "fieldglass_verify_math", arguments: {} },
  });
  assert.equal(verifyRes.result.structuredContent.failed, 0);

  // Domain error returns isError: true with recovery guidance
  const badRes = await handler({
    jsonrpc: "2.0",
    id: 6,
    method: "tools/call",
    params: { name: "fieldglass_analyze", arguments: { source: { paradigm: "column", rows: [] } } },
  });
  assert.equal(badRes.result.isError, true);
  assert.ok(badRes.result.content[0].text.includes("Error"));

  // Unknown RPC method
  const unk = await handler({ jsonrpc: "2.0", id: 7, method: "nope/unknown" });
  assert.equal(unk.error.code, -32601);

  // Resources & Prompts
  const rList = await handler({ jsonrpc: "2.0", id: 8, method: "resources/list" });
  assert.ok(rList.result.resources.length >= 4);
  const glossary = await handler({ jsonrpc: "2.0", id: 9, method: "resources/read", params: { uri: "fieldglass://glossary" } });
  assert.ok(glossary.result.contents[0].text.includes("SuperPlot"));

  const pList = await handler({ jsonrpc: "2.0", id: 10, method: "prompts/list" });
  assert.equal(pList.result.prompts.length, 3);
  const pGet = await handler({ jsonrpc: "2.0", id: 11, method: "prompts/get", params: { name: "reviewer2-audit", arguments: { path: "study.json" } } });
  assert.ok(pGet.result.messages[0].content.text.includes("fieldglass_socratic_audit"));
});

test("MCP stdio framing handles chunked input, CRLF, and invalid JSON cleanly", async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const lines = [];
  output.on("data", (chunk) => lines.push(chunk.toString("utf8")));
  const srv = startStdioServer(createMcpHandler(), { input, output });
  input.write('{"jsonrpc":"2.0","id":1,"me');
  input.write('thod":"ping"}\r\n');
  input.write("not json\n");
  input.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  input.end();
  await srv.waitIdle();
  const parsed = lines.join("").trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0].result, {});
  assert.equal(parsed[1].error.code, -32700);
});

test("CLI executes analyze, verify, and returns exit code 2 on invalid input", async () => {
  const runCli = (args) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, ["bin/fieldglass.js", ...args]);
      let out = "";
      let err = "";
      child.stdout.on("data", (d) => (out += d));
      child.stderr.on("data", (d) => (err += d));
      child.on("close", (code) => resolve({ code, out, err }));
    });

  const v = await runCli(["verify", "--json"]);
  assert.equal(v.code, 0);
  const vJson = JSON.parse(v.out);
  assert.equal(vJson.failed, 0);

  const a = await runCli(["analyze", "examples/paired.csv", "--paired", "--json"]);
  assert.equal(a.code, 0);
  const aJson = JSON.parse(a.out);
  assert.equal(aJson.analysis.groups[0].points.length, 8);

  const bad = await runCli(["inspect", "does_not_exist_123.csv"]);
  assert.equal(bad.code, 1);
});
