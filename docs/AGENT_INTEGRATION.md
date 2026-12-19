# Agent Integration: MCP Server & Composable CLI

Fieldglass Studio exposes a **zero-dependency, pure-ESM Model Context Protocol (MCP) stdio server** (`bin/fieldglass-mcp.js`) and a **composable Unix CLI** (`bin/fieldglass.js`) backed by one shared action dispatcher (`src/agent/actions.js`). Every calculation runs locally in double-precision JavaScript with zero network access (`openWorldHint: false`).

## Quick Test (CLI)
```bash
node bin/fieldglass.js verify --json
node bin/fieldglass.js analyze examples/paired.csv --paired --json
node bin/fieldglass.js analyze dose-response --json
node bin/fieldglass.js render survival --audience scicomm --preset nature-2col --out fig_survival.svg
node bin/fieldglass.js convert dose-response --to pzfx --out dose_response.pzfx
node bin/fieldglass.js audit superplot --subskill design --json
```
Exit codes: `0` success · `2` validation/domain error (structured JSON to stderr) · `1` runtime error.

## MCP Server (`fieldglass-mcp`)
- **Transport**: Newline-delimited JSON-RPC 2.0 over UTF-8 `stdin`/`stdout` (logs strictly to `stderr`).
- **Protocol versions**: `2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05` (with `ToolAnnotations`, `structuredContent`, and backward-compatible text `content`).
- **Privacy by default**: All SVG renders strip `<title>` tooltips and `data-unit` attributes; R/Python scripts omit unit IDs.

### The 10 Deep Tools
| Tool | Read-Only | Purpose |
| --- | --- | --- |
| `fieldglass_inspect` | Yes | Inspect `.json` (v1/v2), `.pzfx`, `.csv`/`.tsv`, or inline table; returns paradigm, counts, hygiene log, preview rows |
| `fieldglass_analyze` | Yes | Run full biostatistics engine across all 6 paradigms with test/model overrides & exact CIs |
| `fieldglass_lint` | Yes | Pre-Flight Statistical & Visual-Communication Linter with optional `fixPatch` |
| `fieldglass_render_svg` | Optional `outPath` | Render byte-identical DOM-free publication SVG (`peer` or `scicomm`, CVD simulation, journal presets) |
| `fieldglass_compose_layout` | Optional `outPath` | Compose 2–4 workbook sheets into a multi-panel journal figure (`1x2`, `2x1`, `2x2`, `1+2`) |
| `fieldglass_eject_code` | Optional `outPath` | Generate ID-free runnable R & Python scripts + Peer & SciComm captions |
| `fieldglass_workbook_edit` | No (supports `dryRun`) | Atomic workbook mutations (`reverseContrast`, `updateOptions`, `toggleExclusion`, `applyLintFix`) |
| `fieldglass_convert` | Optional `outPath` | Convert losslessly between `.pzfx`, `.csv`, and Fieldglass v2 Workbook JSON |
| `fieldglass_socratic_audit` | Yes | Headless Jane Street Socratic Reviewer (`generate` probing questions / `evaluate` rationale) |
| `fieldglass_verify_math` | Yes | Run built-in numerical self-verification checks across all statistical families |

### Resources (`fieldglass://`)
- `fieldglass://glossary` (`GLOSSARY.md`)
- `fieldglass://catalog/paradigms`
- `fieldglass://catalog/equations`
- `fieldglass://catalog/presets`
- `fieldglass://examples/{name}` (`paired`, `superplot`, `dose-response`, `grouped`, `survival`, `contingency`, `roc`)

### Workflow Prompts
- `analyze-experiment`
- `reviewer2-audit`
- `dual-audience-figure`

## Ready-to-Copy MCP Client Configurations

### Claude Desktop
`~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows):
```json
{
  "mcpServers": {
    "fieldglass": {
      "command": "node",
      "args": ["/absolute/path/to/oss-graphpad-prism/bin/fieldglass-mcp.js"]
    }
  }
}
```

### Claude Code (`.mcp.json`)
```json
{
  "mcpServers": {
    "fieldglass": {
      "command": "node",
      "args": ["./bin/fieldglass-mcp.js"]
    }
  }
}
```
Or via CLI: `claude mcp add --scope project fieldglass -- node ./bin/fieldglass-mcp.js`

### Cursor (`.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "fieldglass": {
      "command": "node",
      "args": ["./bin/fieldglass-mcp.js"]
    }
  }
}
```

### Antigravity (`~/.gemini/config/mcp_config.json`)
```json
{
  "mcpServers": {
    "fieldglass": {
      "command": "node",
      "args": ["/absolute/path/to/oss-graphpad-prism/bin/fieldglass-mcp.js"]
    }
  }
}
```

### OpenAI Codex CLI (`~/.codex/config.toml`)
```toml
[mcp_servers.fieldglass]
command = "node"
args = ["/absolute/path/to/oss-graphpad-prism/bin/fieldglass-mcp.js"]
```
