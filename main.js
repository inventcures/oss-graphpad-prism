import { readingCopy } from "./reading.js";
import { report } from "./report.js";
import { plot } from "./plot.js";
import { csv, parseProject } from "./data.js";
export function evaluate(project) {
  const summary = report(project);
  const title =
    (project.synthetic ? "Example · " : "") +
    (project.title || "Comparison of two conditions");
  return { ...summary, svg: plot(summary.result, { ...project, title }) };
}
export function figureFile(project, width) {
  const { svg } = evaluate(project);
  svg.querySelectorAll("title").forEach((node) => node.remove());
  svg.querySelectorAll("[data-unit]").forEach((node) => {
    node.removeAttribute("data-unit");
    node.removeAttribute("data-group");
  });
  const mm = String(width) === "89" ? 89 : 175;
  svg.setAttribute("width", mm + "mm");
  svg.setAttribute("height", (mm * 412) / 760 + "mm");
  return new Blob([new XMLSerializer().serializeToString(svg)], {
    type: "image/svg+xml",
  });
}
async function raster(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 3040;
    canvas.height = 1648;
    canvas.getContext("2d").drawImage(img, 0, 0, 3040, 1648);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) =>
        b ? resolve(b) : reject(Error("Unable to create PNG. Try SVG.")),
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function download(kind, project, width) {
  let blob;
  if (kind === "png" || kind === "svg") {
    blob = figureFile(project, width);
    if (kind === "png") blob = await raster(blob);
  } else if (kind === "html")
    blob = new Blob([readingCopy(project, evaluate(project))], {
      type: "text/html",
    });
  else if (kind === "r")
    blob = new Blob([report(project).script], { type: "text/plain" });
  else if (kind === "csv") {
    if (
      project.rows.some(
        (row) =>
          row.slice(0, 2).some((v) => /^\s*[=+@-]/.test(v)) ||
          !Number.isFinite(Number(row[2])),
      )
    )
      throw Error(
        "Check numbers and remove formula prefixes from labels before spreadsheet export.",
      );
    blob = new Blob([csv(project)], { type: "text/csv" });
  } else {
    const text = JSON.stringify(project, null, 2);
    parseProject(text);
    blob = new Blob([text], { type: "application/json" });
  }
  const link = document.createElement("a");
  link.download =
    (project.synthetic ? "example-" : "") +
    (project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 64)
      .replace(/^-|-$/g, "") || "fieldglass") +
    "." +
    kind;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
