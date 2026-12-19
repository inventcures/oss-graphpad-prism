import { importRows, parseProject } from "./data.js";
import { report } from "./report.js";
import { $, text, table } from "./workspace.js";
import sample from "./examples/paired.csv";
import independent from "./examples/independent.csv";
import repeats from "./examples/repeats.csv";
const fixtures = { paired: sample, independent, repeats };
export function demo(kind) {
  const paired = kind !== "independent";
  return {
    version: 1,
    synthetic: true,
    paired,
    repeats: kind === "repeats",
    reverse: false,
    rows: importRows(fixtures[kind], { paired }),
    title: {
      paired: "Cell viability after 48 hours",
      independent: "Response in two independent groups",
      repeats: "Repeated readings per donor",
    }[kind],
    unit: kind === "paired" ? "%" : "",
  };
}
export function intake(replace) {
  const dialog = $("importDialog");
  const file = $("file"),
    paste = $("paste");
  let candidate,
    source = "",
    saved = false,
    synthetic = false;
  const settings = [
    "format",
    "importDesign",
    "importRepeats",
    "importTitle",
    "importUnit",
  ];
  function preview() {
    candidate = null;
    $("apply").disabled = true;
    $("preview").replaceChildren();
    text("problem", "");
    for (const id of settings) $(id).disabled = saved;
    if (!source) return;
    try {
      if (!saved && !$("importDesign").value)
        throw Error("Choose a study design to preview the comparison.");
      const paired = $("importDesign").value === "paired";
      const project = saved
        ? parseProject(source)
        : {
            version: 1,
            reverse: false,
            synthetic,
            paired,
            repeats: $("importRepeats").checked,
            title: $("importTitle").value.trim() || "Measurement",
            unit: $("importUnit").value.trim(),
            rows: importRows(source, { paired, format: $("format").value }),
          };
      if (saved) {
        $("importTitle").value = project.title;
        $("importUnit").value = project.unit;
        $("importDesign").value = project.paired ? "paired" : "independent";
        $("importRepeats").checked = project.repeats;
      }
      const preview = $("preview");
      preview.append(
        table(["Unit ID", "Condition", "Value"], project.rows.slice(0, 4)),
      );
      try {
        const summary = report(project);
        preview.prepend(
          (project.synthetic ? "Synthetic example. " : "") +
            summary.contrast +
            " · " +
            summary.count +
            " · " +
            project.rows.length +
            " readings",
        );
      } catch (error) {
        if (!saved) throw error;
        preview.prepend("Saved draft. " + error.message);
      }
      candidate = project;
      $("apply").disabled = false;
    } catch (error) {
      text("problem", error.message);
    }
  }
  for (const id of settings) $(id).oninput = preview;
  function clear(keepFile = false) {
    saved = false;
    synthetic = false;
    if (!keepFile) file.value = "";
    text("template", "Try sample data");
    $("format").value = "auto";
    $("importDesign").value = "";
    $("importRepeats").checked = false;
    $("importTitle").value = "";
    $("importUnit").value = "";
  }
  $("template").onclick = () => {
    if (synthetic) {
      clear();
      source = paste.value = "";
      preview();
      return;
    }
    clear();
    text("template", "Clear sample");
    source = paste.value = sample;
    synthetic = true;
    $("importDesign").value = "paired";
    $("importTitle").value = "Cell viability after 48 hours";
    $("importUnit").value = "%";
    preview();
  };
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    clear(true);
    source = paste.value = "";
    preview();
    try {
      if (!/\.json$/i.test(selected.name) && selected.size > 8000000)
        throw Error("Choose a file smaller than 8 MB.");
      const data = await selected.text();
      if (selected !== file.files[0] || !dialog.open) return;
      saved = /\.json$/i.test(selected.name);
      source = data;
      if (!saved) paste.value = data;
      preview();
    } catch (error) {
      text("problem", error.message);
    }
  };
  paste.oninput = () => {
    if (saved || (synthetic && !paste.value)) clear();
    file.value = "";
    source = paste.value;
    preview();
  };
  $("apply").onclick = () => {
    if (candidate) {
      dialog.close();
      replace(candidate, saved);
    }
  };
  return (raw = "") => {
    clear();
    source = paste.value = raw;
    preview();
    dialog.showModal();
    paste.focus();
  };
}
