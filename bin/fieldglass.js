#!/usr/bin/env node
// Composable Unix CLI sharing the exact same pure-ESM core actions as MCP.
import { readFile } from "node:fs/promises";
import { runAction, ActionError } from "../src/agent/actions.js";
import { createMcpHandler, startStdioServer } from "../src/mcp/server.js";

function parseArgs(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      pos.push(a);
    }
  }
  return { pos, flags };
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2));
  const cmd = pos[0];
  const target = pos[1];

  if (!cmd || flags.help || cmd === "help") {
    process.stdout.write(
      `Fieldglass Studio CLI\n\nCommands:\n  inspect <path> [--sheet id] [--json]\n  analyze <path|example> [--paired] [--method m] [--model m] [--json]\n  lint <path> [--json]\n  render <path> [--audience peer|scicomm] [--preset nature-2col] [--out fig.svg]\n  layout <workbook.json> [--grid 1+2] [--preset nature-2col] [--out fig.svg]\n  eject <path> [--lang r|python|both] [--out script]\n  convert <path> --to pzfx|v2-json|csv [--out file]\n  audit <path> [--subskill design] [--json]\n  verify [--json]\n  mcp  (launch stdio MCP server)\n`,
    );
    return;
  }
  if (cmd === "mcp") {
    startStdioServer(createMcpHandler());
    return;
  }

  const makeSource = async () => {
    const EXAMPLES = new Set(["paired", "superplot", "dose-response", "grouped", "survival", "contingency", "roc"]);
    if (target && EXAMPLES.has(target)) return { example: target };
    if (target === "-") {
      let data = "";
      for await (const chunk of process.stdin) data += chunk;
      const lines = data.trim().split(/\r?\n/).map((l) => l.split(/[,\t]/));
      return { paradigm: flags.paradigm || "column", rows: lines, paired: Boolean(flags.paired) };
    }
    if (!target) throw new ActionError("MISSING_TARGET", "Specify a file path or example preset.");
    return {
      path: target,
      sheetId: flags.sheet,
      paired: Boolean(flags.paired),
      superPlot: Boolean(flags.superplot),
      repeats: Boolean(flags.repeats),
      method: flags.method,
      model: flags.model,
    };
  };

  let res;
  if (cmd === "verify") res = await runAction("fieldglass_verify_math", {});
  else if (cmd === "inspect") res = await runAction("fieldglass_inspect", { source: await makeSource() });
  else if (cmd === "analyze") res = await runAction("fieldglass_analyze", { source: await makeSource(), method: flags.method, postHoc: flags.posthoc, model: flags.model, reverse: Boolean(flags.reverse) });
  else if (cmd === "lint") res = await runAction("fieldglass_lint", { source: await makeSource() });
  else if (cmd === "render") res = await runAction("fieldglass_render_svg", { source: await makeSource(), audience: flags.audience || "peer", journalPreset: flags.preset, plotType: flags.plot, palette: flags.palette, cvdMode: flags.cvd || "normal", outPath: flags.out });
  else if (cmd === "layout") res = await runAction("fieldglass_compose_layout", { path: target, grid: flags.grid || "1+2", preset: flags.preset || "nature-2col", audience: flags.audience || "peer", outPath: flags.out });
  else if (cmd === "eject") res = await runAction("fieldglass_eject_code", { source: await makeSource(), language: flags.lang || "both", outPath: flags.out });
  else if (cmd === "convert") res = await runAction("fieldglass_convert", { source: await makeSource(), targetFormat: flags.to || "v2-json", outPath: flags.out });
  else if (cmd === "audit") res = await runAction("fieldglass_socratic_audit", { source: await makeSource(), mode: flags.answer ? "evaluate" : "generate", subskill: flags.subskill || "design", selectedKey: flags.answer });
  else throw new ActionError("UNKNOWN_CMD", `Unknown command: ${cmd}`);

  if (flags.json || cmd === "verify") {
    process.stdout.write(JSON.stringify(res, null, 2) + "\n");
  } else if (res.svg) {
    process.stdout.write(res.svg + "\n");
  } else if (res.content) {
    process.stdout.write(res.content + "\n");
  } else {
    process.stdout.write(JSON.stringify(res, null, 2) + "\n");
  }
}

main().catch((err) => {
  const isDomain = err instanceof ActionError || /Row \d+|Enter |Invalid|Not a valid/.test(err.message);
  process.stderr.write(JSON.stringify({ error: err.message, code: err.code || (isDomain ? "VALIDATION_ERROR" : "RUNTIME_ERROR") }) + "\n");
  process.exit(isDomain ? 2 : 1);
});
