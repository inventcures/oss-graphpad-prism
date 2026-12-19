// Run against the real standalone document. Capture downloads before they reach disk.
export async function checkWorkbench() {
  const el = (id) => document.getElementById(id);
  const click = (id) => el(id).click();
  const check = (ok, what) => {
    if (!ok) throw Error(what);
  };
  const set = (node, value, event = "input") => {
    node.value = value;
    node.dispatchEvent(new Event(event, { bubbles: true }));
  };
  const result = () => el("estimate").textContent;
  const start = result();
  check(start.includes("24.88"), "opening result");
  el("chart")
    .querySelector('[data-unit="D01"]')
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  check(document.activeElement.value === "92", "trace plotted point to row");
  set(el("grid").tBodies[0].rows[0].cells[3].firstChild, "75");
  check(result() !== start, "live table");
  click("undo");
  check(result() === start, "undo");
  click("redo");
  check(result() !== start, "redo");
  click("undo");
  click("reverse");
  check(!result().startsWith("-"), "direction");
  check(
    el("grid").querySelector("th.group0").textContent === "Treatment",
    "table markers after reversal",
  );
  click("reverse");
  click("open");
  set(el("paste"), "ID,A,B\nD01,1,\nD02,2,4");
  set(el("importDesign"), "paired");
  check(
    el("apply").disabled && el("problem").textContent.includes("missing"),
    "reject missing pair",
  );
  set(el("paste"), "ID,Before,After\npatient024,9,6\nD02,8,7\nD03,7,8");
  set(el("importUnit"), "mg/L");
  check(el("preview").textContent.includes("3 pairs"), "preview counts");
  click("apply");
  check(result() === "-1 mg/L", "paired import");
  click("analysisTab");
  check(el("method").textContent.includes("Paired"), "test selection");
  click("captionTab");
  check(
    el("caption").textContent.includes("no mean difference"),
    "uncertainty",
  );
  click("technical");
  check(el("caption").textContent.includes("df = 2"), "technical result");
  click("figureTab");
  const captured = {};
  const original = HTMLAnchorElement.prototype.click;
  const urls = new Map();
  const create = URL.createObjectURL;
  URL.createObjectURL = (blob) => {
    const url = create.call(URL, blob);
    urls.set(url, blob);
    return url;
  };
  HTMLAnchorElement.prototype.click = function () {
    captured[this.download.split(".").pop()] = urls.get(this.href);
  };
  try {
    for (const kind of ["json", "svg", "png", "html", "r", "csv"]) {
      click("export");
      document.querySelector('[data-kind="' + kind + '"]').click();
      for (let i = 0; !captured[kind] && i < 100; i++)
        await new Promise((resolve) => setTimeout(resolve, 20));
      check(
        captured[kind],
        "missing " + kind + " " + el("exportError").textContent,
      );
      const file = await captured[kind];
      if (kind === "png") {
        const bitmap = await createImageBitmap(file);
        check(bitmap.width === 3040, "PNG size");
        bitmap.close();
      } else {
        const content = await file.text();
        check(
          content.includes("patient024") ===
            ["json", "csv", "html"].includes(kind),
          "ID handling " + kind,
        );
        if (kind === "svg")
          check(
            new DOMParser().parseFromString(content, "image/svg+xml")
              .documentElement.localName === "svg",
            "SVG parse",
          );
      }
    }
  } finally {
    HTMLAnchorElement.prototype.click = original;
    URL.createObjectURL = create;
  }
  set(el("examples"), "independent", "change");
  check(result().trim() === "4", "independent example");
  set(el("examples"), "repeats", "change");
  click("analysisTab");
  check(el("analysisBody").textContent.includes("8, 10"), "technical readings");
  click("open");
  const transfer = new DataTransfer();
  transfer.items.add(new File([await captured.json], "resume.json"));
  el("file").files = transfer.files;
  el("file").dispatchEvent(new Event("change"));
  for (let i = 0; el("apply").disabled && i < 100; i++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  click("apply");
  check(
    result() === "-1 mg/L" && el("source").textContent === "Your data",
    "JSON reopen",
  );
  click("open");
  click("template");
  set(el("paste"), el("paste").value.replace("65", "75"));
  check(
    el("preview").textContent.includes("Synthetic"),
    "edited sample keeps provenance",
  );
  click("template");
  set(
    el("paste"),
    "id,condition,value\n1,A,2\n2,B,8\n3,A,2\n1,B,7\n3,B,6\n2,A,1",
  );
  set(el("importDesign"), "paired");
  click("apply");
  el("grid").querySelector("button.remove").click();
  check(
    el("contrast").textContent === "B minus A",
    "preserve direction after deletion",
  );
  click("undo");
  click("undo");
  click("new");
  click("create");
  check(!el("empty").hidden, "blank table");
  click("undo");
  check(result() === "-1 mg/L", "recover replaced sheet");
  click("new");
  set(el("blankDesign"), "independent");
  click("create");
  const inputs = Array.from(
    el("grid").tBodies[0].rows,
    (row) => row.cells[3].firstChild,
  );
  ["5", "7", "8", "12"].forEach((value, i) => set(inputs[i], value));
  check(result().trim() === "3", "blank independent example");
  set(inputs[1], "no");
  check(el("summary").hidden, "invalid edit hides stale summary");
  el("error").querySelector("button").click();
  check(document.activeElement === inputs[1], "go to invalid cell");
  set(inputs[1], "7");
  click("editLabels");
  set(el("labelA"), "Baseline");
  set(el("unit"), "ng/mL");
  click("update");
  check(
    el("contrast").textContent === "Treatment minus Baseline" &&
      result() === "3 ng/mL",
    "labels",
  );
  check(
    el("chart").scrollWidth <= el("chart").clientWidth + 1,
    "readable figure width",
  );
  return "Passed edits, undo and redo, reversal, validation, preview, analysis, captions, all six exports, JSON reopen and blank table.";
}
