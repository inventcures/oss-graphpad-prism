import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
await build({
  entryPoints: ["ui.js"],
  bundle: true,
  outfile: "app.js",
  loader: { ".csv": "text" },
});
const [page, css, script, notice] = await Promise.all(
  ["playground.html", "style.css", "app.js", "THIRD_PARTY.txt"].map((p) =>
    readFile(p, "utf8"),
  ),
);
const html = page
  .replace(
    /<link rel="stylesheet" href="style.css"\s*\/>/,
    () => "<style>" + css + "</style>",
  )
  .replace('<script defer src="app.js"></script>', "")
  .replace(
    "</body>",
    () => "<script>\n/*" + notice + "*/\n" + script + "</script></body>",
  );
if (!html.includes("<style>") || html.includes('src="app.js"'))
  throw Error("Could not inline resources.");
await writeFile("Fieldglass.html", html);
