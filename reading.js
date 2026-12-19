function escapeText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
export function readingCopy(project, { result, technical, publicText, svg }) {
  const [a, b] = result.groups;
  const title = escapeText(project.title || "Comparison of two conditions");
  const headings = project.paired
    ? ["Unit ID", a.name, b.name, b.name + " minus " + a.name]
    : ["Unit ID", "Condition", "Value"];
  const rows = project.paired
    ? a.points.map(({ id, value }, i) => {
        const other = b.points[i].value;
        return [id, value, other, Number((other - value).toPrecision(12))];
      })
    : result.groups.flatMap((group) =>
        group.points.map(({ id, value }) => [id, group.name, value]),
      );
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>body{font:17px/1.5 system-ui;color:#163542;max-width:850px;margin:3vw auto;padding:1rem;overflow-wrap:anywhere}svg,table{width:100%;height:auto}table{border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{padding:.4em;border-bottom:1px solid #ccd9da;text-align:right}th:first-child,td:first-child{text-align:left}tr,svg{break-inside:avoid}</style>
<h1>${title}</h1><p>${escapeText(publicText)}</p>
${svg.outerHTML}
<h2>Statistical summary</h2><p>${escapeText(technical)}</p>
<table><caption>Analyzed values ${escapeText(project.unit)}${project.paired && project.unit.trim() === "%" ? " (differences in percentage points)" : ""}</caption>
<thead><tr>${headings.map((h) => '<th scope="col">' + escapeText(h) + "</th>").join("")}</tr></thead>
<tbody>${rows.map((row) => "<tr>" + row.map((x) => "<td>" + escapeText(x) + "</td>").join("") + "</tr>").join("\n")}</tbody></table></html>`;
}
