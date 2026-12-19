import { readingCopy } from "./reading.js";
import { report } from "./report.js";
import { plot } from "./plot.js";
import { csv, parseProject } from "./data.js";
export { example, parse, parseProject } from "./data.js";
export function evaluate(project) {
  const summary = report(project);
  return { ...summary, svg: plot(summary.result, project) };
}
export function download(kind, project, width) {
  const formats = {
    html: ["text/html", () => readingCopy(project, evaluate(project))],
    svg: [
      "image/svg+xml",
      () => {
        const { svg } = evaluate(project);
        svg.setAttribute("width", String(width) === "89" ? "89mm" : "175mm");
        return new XMLSerializer().serializeToString(svg);
      },
    ],
    r: ["text/plain", () => report(project).script],
    csv: [
      "text/csv",
      () => {
        if (
          project.rows.some(
            (row) =>
              row.slice(0, 2).some((v) => /^\s*[=+@-]/.test(v)) ||
              !Number.isFinite(Number(row[2])),
          )
        )
          throw Error(
            "Check numeric values and remove formula prefixes from labels before spreadsheet export.",
          );
        return csv(project);
      },
    ],
    json: [
      "application/json",
      () => {
        const text = JSON.stringify({ ...project, version: 1 }, null, 2);
        parseProject(text);
        return text;
      },
    ],
  };
  const [type, generate] = formats[kind];
  const link = document.createElement("a");
  link.download = "fieldglass." + kind;
  link.href = URL.createObjectURL(new Blob([generate()], { type }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
