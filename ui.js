import { evaluate, download } from "./main.js";
import { fmt } from "./report.js";
import { demo, intake } from "./intake.js";
import { $, text, table, names, renderGrid, addRow } from "./workspace.js";
let project = demo("paired"),
  wide = true,
  result,
  tab = "figure",
  audience = "publicText";
let saved = JSON.stringify(project);
const past = [],
  future = [];
function checkpoint() {
  past.push({ project: structuredClone(project), wide });
  if (past.length > 30) past.shift();
  future.length = 0;
  text("notice", "");
}
function travel(from, to) {
  if (!from.length) return;
  to.push({ project, wide });
  ({ project, wide } = from.pop());
  render();
}
$("undo").onclick = () => travel(past, future);
$("redo").onclick = () => travel(future, past);
const openImport = intake((next, restored) => replace(next, restored));
function replace(next, restored = false) {
  checkpoint();
  project = next;
  wide = true;
  tab = "figure";
  if (restored || project.synthetic) saved = JSON.stringify(project);
  render();
  text("notice", "Sheet replaced. Undo restores the previous data.");
  $("sheet").scrollTop = 0;
}
function views() {
  for (const name of ["figure", "analysis", "caption"]) {
    $(name + "Tab").setAttribute("aria-pressed", tab === name);
    $(name + "Tab").disabled = !result;
    $(name + "Panel").hidden = !result || tab !== name;
  }
  $("summary").hidden = !result;
  $("empty").hidden = !!result;
  $("reverse").disabled = !result;
  for (const style of ["publicText", "technical"])
    $(style).setAttribute("aria-pressed", audience === style);
  text("caption", result?.[audience] || "");
}
function analysis() {
  const {
    result: { groups },
    repeatCount,
    technical,
  } = result;
  text("method", project.paired ? "Paired t test" : "Welch’s t test");
  const lines = groups.map((g) => [
    g.name,
    project.rows.filter((r) => r[1] === g.name).length,
    g.points.length,
    fmt(g.mean),
  ]);
  const body = $("analysisBody");
  body.replaceChildren(
    table(["Condition", "Readings", "Units", "Mean " + project.unit], lines),
  );
  const details = document.createElement("p");
  details.textContent = technical;
  body.append(details);
  if (repeatCount) {
    const rows = [];
    const readings = new Map();
    for (const [id, name, value] of project.rows) {
      const key = JSON.stringify([name.trim(), id.trim()]);
      if (!readings.has(key)) readings.set(key, []);
      readings.get(key).push(value);
    }
    for (const g of groups)
      for (const p of g.points) {
        const values = readings.get(JSON.stringify([g.name, p.id]));
        if (values.length > 1)
          rows.push([p.id, g.name, values.join(", "), fmt(p.value)]);
      }
    body.append(
      "Each unit has equal weight, even if reading counts differ.",
      table(["ID", "Condition", "Readings", "Mean"], rows),
    );
  }
}
function drawFigure(svg) {
  const stack = document.createElement("div");
  stack.className = "mobilePlot";
  for (const viewBox of ["0 40 461 366", "472 40 288 366"]) {
    const panel = svg.cloneNode(true);
    panel.setAttribute("viewBox", viewBox);
    panel.setAttribute("aria-hidden", "true");
    stack.append(panel);
  }
  stack.setAttribute("role", "img");
  stack.setAttribute("aria-label", svg.querySelector("desc").textContent);
  svg.classList.add("fullPlot");
  $("chart").replaceChildren(svg, stack);
}
function trace(id) {
  for (const node of document.querySelectorAll("#chart .linked,#grid .linked"))
    node.classList.remove("linked");
  if (!id) return;
  for (const mark of $("chart").querySelectorAll("[data-unit]")) {
    if (mark.dataset.unit === id) mark.classList.add("linked");
  }
  for (const row of $("grid").tBodies[0].rows) {
    if (row.cells[1].firstChild.value === id) row.classList.add("linked");
  }
}
$("chart").onclick = (e) => {
  const mark = e.target.closest("[data-unit]");
  if (!mark) return;
  const { unit, group } = mark.dataset;
  const row = [...$("grid").tBodies[0].rows].find(
    (tr) =>
      tr.cells[1].firstChild.value === unit &&
      (wide || !group || tr.cells[2].firstChild.value === group),
  );
  if (!row) return;
  const col = wide ? (group ? names(project.rows).indexOf(group) + 2 : 2) : 3;
  row.cells[col].firstChild.focus();
};
$("chart").onpointerover = (e) =>
  trace(e.target.closest("[data-unit]")?.dataset.unit);
$("chart").onpointerleave = () => trace();
$("grid").onfocusin = (e) =>
  trace(e.target.closest("tr")?.cells[1].firstChild?.value);
$("grid").onfocusout = () => trace();
function update() {
  if (wide) {
    const cells = $("grid").tHead.rows[0].cells;
    cells[2].className = project.reverse ? "group1" : "group0";
    cells[3].className = project.reverse ? "group0" : "group1";
  }
  const { rows, paired, synthetic } = project;
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  text(
    "dirty",
    saved === JSON.stringify(project)
      ? synthetic
        ? "Local example"
        : "Saved project"
      : "Unsaved changes",
  );
  text("source", synthetic ? "Example data" : "Your data");
  text("projectName", project.title || "Untitled comparison");
  text(
    "hint",
    synthetic
      ? "Try editing a value, or choose Use my data to replace this example."
      : "Work stays in this tab. Save a project to resume later.",
  );
  text(
    "designHelp",
    paired
      ? "Match the same donor or sample across both conditions."
      : "Use unique IDs for separate donors or samples in each group.",
  );
  const oldInvalid = $("grid").querySelector(".invalid");
  oldInvalid?.classList.remove("invalid");
  $("grid")
    .querySelectorAll("[aria-invalid]")
    .forEach((input) => {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    });
  text("error", "");
  try {
    result = evaluate(project);
    drawFigure(result.svg);
    if ($("grid").contains(document.activeElement))
      trace(document.activeElement.closest("tr")?.cells[1].firstChild?.value);
    text(
      "key",
      "Select a point to find its row. " +
        (paired ? "Lines join pairs. Open circles show changes. " : "") +
        "Short bars mark means. The diamond and whiskers show the mean difference and 95% confidence interval.",
    );
    text(
      "estimate",
      [fmt(result.result.difference), result.units].filter(Boolean).join(" "),
    );
    text("interval", "95% confidence interval: " + result.interval);
    text("contrast", result.contrast);
    text("interpretation", result.interpretation);
    analysis();
  } catch (error) {
    result = null;
    $("chart").replaceChildren();
    let message = error.message;
    let invalidInput;
    const row = message.match(/row (\d+)/i);
    if (row) {
      const index = Number(row[1]) - 1;
      const tr = [...$("grid").tBodies[0].rows].find((el) =>
        el.dataset.indices.split(",").includes(String(index)),
      );
      if (tr) {
        tr.classList.add("invalid");
        const column = /numeric|outcome/.test(message)
          ? wide
            ? tr.dataset.indices.split(",").indexOf(String(index)) + 2
            : 3
          : !wide && /condition/.test(message)
            ? 2
            : 1;
        invalidInput = tr.cells[column].firstChild;
        invalidInput.setAttribute("aria-invalid", "true");
        invalidInput.setAttribute("aria-describedby", "error");
        if (wide)
          message = message.replace(
            /row \d+/i,
            "row " + tr.rowIndex + " (" + rows[index][1] + ")",
          );
      }
    }
    const blank = rows.every((r) => !r[2]);
    text("error", blank ? "" : message);
    if (invalidInput && !blank) {
      const go = document.createElement("button");
      go.type = "button";
      go.textContent = "Go to row";
      go.onclick = () => invalidInput.focus();
      $("error").append(" ", go);
    }
    text(
      "emptyText",
      blank
        ? "Enter a number in every value cell. Use at least two units in each condition."
        : message,
    );
  }
  views();
}
function render() {
  $("design").value = project.paired ? "paired" : "independent";
  $("repeats").checked = project.repeats;
  wide = renderGrid(project, wide, {
    paste: openImport,
    edit(indices, col, value, first) {
      if (first) checkpoint();
      for (const index of indices) project.rows[index][col] = value;
      update();
    },
    remove(indices, index) {
      checkpoint();
      const old = names(project.rows);
      project.rows = project.rows.filter((_, i) => !indices.includes(i));
      const current = names(project.rows);
      if (old.length === 2 && current.length === 2 && old[0] !== current[0])
        project.reverse = !project.reverse;
      render();
      const body = $("grid").tBodies[0];
      body.rows[Math.min(index, body.rows.length - 1)]
        ?.querySelector("button")
        .focus();
    },
  });
  update();
}
$("layout").onclick = () => {
  wide = !wide;
  render();
};
$("design").onchange = () => {
  checkpoint();
  project.paired = $("design").value === "paired";
  wide = true;
  render();
};
$("repeats").onchange = () => {
  checkpoint();
  project.repeats = $("repeats").checked;
  render();
};
$("reverse").onclick = () => {
  checkpoint();
  project.reverse = !project.reverse;
  update();
};
$("add").onclick = () => {
  try {
    checkpoint();
    addRow(project, wide);
    render();
    const inputs = $("grid").tBodies[0].lastChild.querySelectorAll("input");
    inputs[wide ? 1 : 0].focus();
  } catch (error) {
    text("notice", error.message);
  }
};
for (const name of ["figure", "analysis", "caption"])
  $(name + "Tab").onclick = () => {
    tab = name;
    views();
  };
for (const style of ["publicText", "technical"])
  $(style).onclick = () => {
    audience = style;
    views();
  };
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("caption").textContent);
    text("notice", "Caption copied.");
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("caption"));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    text("notice", "Caption selected. Use your device’s Copy command.");
  }
};
document
  .querySelectorAll(".close")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$("help").onclick = () => $("guideDialog").showModal();
$("open").onclick = $("pasteButton").onclick = () => openImport();
$("examples").onchange = (e) => {
  if (e.target.value) replace(demo(e.target.value));
  e.target.value = "";
};
$("new").onclick = () => {
  text("blankError", "");
  $("blankDialog").showModal();
};
const value = (id) => $(id).value.trim();
function checkLabels(a, b) {
  if (!a || !b || a === b) throw Error("Enter two different condition names.");
}
$("create").onclick = () => {
  const a = value("first"),
    b = value("second"),
    paired = value("blankDesign") === "paired";
  try {
    checkLabels(a, b);
  } catch (error) {
    text("blankError", error.message);
    return;
  }
  $("blankDialog").close();
  replace({
    version: 1,
    title: value("blankTitle") || "Measurement",
    unit: value("blankUnit"),
    paired,
    repeats: false,
    reverse: false,
    synthetic: false,
    rows: [1, 2].flatMap((i) => [
      ["A" + i, a, ""],
      [(paired ? "A" : "B") + i, b, ""],
    ]),
  });
  $("grid").tBodies[0].rows[0].cells[paired ? 2 : 3].firstChild.focus();
};
$("editLabels").onclick = () => {
  const labels = names(project.rows);
  $("title").value = project.title;
  $("unit").value = project.unit;
  for (const [i, id] of ["labelA", "labelB"].entries()) {
    $(id).value = labels[i] || "";
    $(id).disabled = labels.length !== 2;
  }
  text("labelError", "");
  $("labelsDialog").showModal();
};
$("update").onclick = () => {
  const old = names(project.rows),
    labels = [value("labelA"), value("labelB")];
  if (old.length === 2)
    try {
      checkLabels(...labels);
    } catch (error) {
      text("labelError", error.message);
      return;
    }
  checkpoint();
  if (old.length === 2)
    for (const row of project.rows) row[1] = labels[old.indexOf(row[1])];
  project.title = value("title") || "Measurement";
  project.unit = value("unit");
  $("labelsDialog").close();
  render();
};
const exportsList = document.querySelectorAll("[data-kind]");
$("export").onclick = () => {
  for (const button of exportsList)
    button.disabled = !result && !["json", "csv"].includes(button.dataset.kind);
  text(
    "exportError",
    result ? "" : "Complete the table to export a figure, report or R script.",
  );
  $("exportDialog").showModal();
};
async function save(kind) {
  try {
    await download(kind, project, $("width").value);
    if (kind === "json") {
      saved = JSON.stringify(project);
      text("dirty", "Saved project");
    }
    $("exportDialog").close();
    text(
      "notice",
      kind.toUpperCase() + " download requested. Check your browser downloads.",
    );
  } catch (error) {
    text($("exportDialog").open ? "exportError" : "notice", error.message);
  }
}
$("save").onclick = () => save("json");
for (const button of exportsList)
  button.onclick = () => save(button.dataset.kind);
window.addEventListener("beforeunload", (e) => {
  if (saved !== JSON.stringify(project)) {
    e.preventDefault();
    e.returnValue = true;
  }
});
render();
