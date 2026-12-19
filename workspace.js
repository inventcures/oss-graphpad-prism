import { pairedRows, limit } from "./data.js";
export const $ = (id) => document.getElementById(id);
export const text = (id, value) => {
  $(id).textContent = value;
};
export const names = (rows) => [...new Set(rows.map((r) => r[1]))];
export function table(headings, rows) {
  const el = document.createElement("table");
  const head = el.createTHead().insertRow();
  for (const name of headings) {
    const th = document.createElement("th");
    th.textContent = name;
    head.append(th);
  }
  const body = el.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) tr.insertCell().textContent = value;
  }
  return el;
}
export function renderGrid(project, wide, { edit, remove, paste }) {
  const { rows } = project;
  const pairs = project.paired ? pairedRows(rows) : null;
  const groups = names(rows);
  wide = wide && !!pairs;
  const grid = $("grid");
  const head = grid.tHead;
  const body = grid.tBodies[0];
  head.replaceChildren();
  body.replaceChildren();
  const header = head.insertRow();
  const columns = wide ? ["ID", ...groups] : ["Unit ID", "Condition", "Value"];
  for (const [i, name] of ["#", ...columns, ""].entries()) {
    const th = document.createElement("th");
    if (wide && (i === 2 || i === 3)) th.className = "group" + (i - 2);
    th.textContent = name;
    th.title = name;
    header.append(th);
  }
  const records = wide ? pairs : rows.map((_, i) => [i]);
  $("layout").hidden = !pairs;
  text("layout", wide ? "Long format" : "Paired columns");
  text("count", records.length + (wide ? " pairs" : " readings"));
  records.forEach((indices, index) => {
    const tr = body.insertRow();
    tr.dataset.indices = indices.join(",");
    tr.insertCell().textContent = index + 1;
    const mapping = wide
      ? [
          [indices, 0],
          [[indices[0]], 2],
          [[indices[1]], 2],
        ]
      : [0, 1, 2].map((j) => [indices, j]);
    mapping.forEach(([targets, col], j) => {
      const input = document.createElement("input");
      input.setAttribute("aria-label", columns[j] + " row " + (index + 1));
      input.value = rows[targets[0]][col];
      input.spellcheck = false;
      if (col === 2) input.inputMode = "decimal";
      let first = true;
      input.onfocus = () => {
        first = true;
        tr.classList.add("active");
        input.select();
      };
      input.onblur = () => tr.classList.remove("active");
      input.oninput = () => {
        edit(targets, col, input.value, first);
        first = false;
      };
      input.onkeydown = (e) => {
        if (["Enter", "ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          body.rows[index + (e.key === "ArrowUp" ? -1 : 1)]?.cells[
            j + 1
          ].firstChild.focus();
        }
      };
      input.onpaste = (e) => {
        const raw = e.clipboardData.getData("text/plain");
        if (/[\t\n\r]/.test(raw)) {
          e.preventDefault();
          paste(raw);
        }
      };
      tr.insertCell().append(input);
    });
    const button = document.createElement("button");
    button.type = "button";
    button.className = "remove";
    button.textContent = "×";
    button.disabled = indices.length === rows.length;
    button.setAttribute(
      "aria-label",
      "Delete " + (wide ? "pair " : "row ") + (index + 1),
    );
    button.onclick = () => remove(indices, index);
    tr.insertCell().append(button);
  });
  return wide;
}
export function addRow(project, wide) {
  const { rows } = project;
  if (rows.length + (wide ? 2 : 1) > limit)
    throw Error("This project already has the maximum number of readings.");
  const groups = names(rows);
  const ids = new Set(rows.map((row) => row[0]));
  let i = 1;
  while (ids.has("U" + i)) i++;
  if (wide) for (const group of groups) rows.push(["U" + i, group, ""]);
  else rows.push(["", groups.length === 2 ? groups[0] : "", ""]);
}
