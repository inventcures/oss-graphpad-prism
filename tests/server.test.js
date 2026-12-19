import test from "node:test";
import assert from "node:assert/strict";
import { createAppServer } from "../server.js";

test("Railway HTTP server serves playground, health, verify, analyze, and blocks source.path", async () => {
  const srv = createAppServer();
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const { port } = srv.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    const h = await fetch(`${base}/health`);
    assert.equal(h.status, 200);
    const hj = await h.json();
    assert.equal(hj.status, "ok");

    const v = await fetch(`${base}/api/verify`);
    assert.equal(v.status, 200);
    const vj = await v.json();
    assert.equal(vj.failed, 0);

    const a = await fetch(`${base}/api/analyze`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source: { example: "dose-response" } }),
    });
    assert.equal(a.status, 200);
    const aj = await a.json();
    assert.ok(aj.analysis.curveComparison.foldShift > 10);

    // Security check: arbitrary server-side paths must be blocked
    const bad = await fetch(`${base}/api/analyze`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source: { path: "/etc/passwd" } }),
    });
    assert.equal(bad.status, 400);

    const idx = await fetch(`${base}/`);
    assert.equal(idx.status, 200);
    const html = await idx.text();
    assert.ok(html.includes("Fieldglass"));

    const pg = await fetch(`${base}/playground.html`);
    assert.equal(pg.status, 200);
    const pgHtml = await pg.text();
    assert.ok(pgHtml.includes("figureCanvas"));

    const exp = await fetch(`${base}/explainer.html`);
    assert.equal(exp.status, 200);

    const standalone = await fetch(`${base}/Fieldglass.html`);
    assert.equal(standalone.status, 200);

    const blocked = await fetch(`${base}/server.js`);
    assert.equal(blocked.status, 404);
  } finally {
    await new Promise((resolve) => srv.close(resolve));
  }
});
