import { evaluate, download, example, parse, parseProject } from "./main.js";
const byId = (id) => document.getElementById(id);
const body = document.querySelector("tbody");
const dialog = document.querySelector("dialog");
const exportsList = document.querySelectorAll("[data-kind]");
let project = example();
let audience = "technical";
let result;

function render() {
  byId("notice").textContent = "";
  try {
    result = evaluate(project);
    byId("chart").replaceChildren(result.svg);
    byId("error").textContent = "";
  } catch (error) {
    result = null;
    byId("chart").replaceChildren();
    byId("error").textContent = error.message;
  }
  byId("caption").textContent = result?.[audience] ?? "";
  byId("reverse").disabled = !result;
  for (const button of exportsList)
    button.disabled =
      !result && ["svg", "r", "html"].includes(button.dataset.kind);
}
byId("reverse").onclick = () => {
  project.reverse = !project.reverse;
  render();
};
function showSheet() {
  for (const key of ["title", "unit"]) byId(key).value = project[key];
  for (const key of ["paired", "repeats"]) byId(key).checked = project[key];
  body.replaceChildren();
  byId("count").textContent = project.rows.length + " rows";
  project.rows.forEach((row, i) => {
    const tr = body.insertRow();
    tr.insertCell().textContent = i + 1;
    row.forEach((value, j) => {
      const input = document.createElement("input");
      input.setAttribute(
        "aria-label",
        ["Unit ID", "Condition", "Value"][j] + " row " + (i + 1),
      );
      input.value = value;
      input.oninput = () => {
        row[j] = input.value;
        render();
      };
      input.onkeydown = (e) => {
        if (e.key === "Enter")
          body.rows[i + 1]?.cells[j + 1].firstChild.focus();
      };
      input.onpaste = (e) => {
        const text = e.clipboardData.getData("text/plain");
        if (/[\t\n\r]/.test(text)) {
          e.preventDefault();
          openImport(text);
        }
      };
      tr.insertCell().append(input);
    });
    const remove = document.createElement("button");
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Delete row " + (i + 1));
    remove.onclick = () => {
      project.rows.splice(i, 1);
      showSheet();
      body.rows[Math.min(i, body.rows.length - 1)]
        ?.querySelector("button")
        .focus();
    };
    tr.insertCell().append(remove);
  });
  render();
}
for (const key of ["title", "unit", "paired", "repeats"]) {
  const input = byId(key);
  input.oninput = () => {
    project[key] = input.type === "checkbox" ? input.checked : input.value;
    render();
  };
}
byId("add").onclick = () => {
  project.rows.push(["", "", ""]);
  showSheet();
  body.lastElementChild.querySelector("input").focus();
};
for (const key of ["technical", "publicText"]) {
  byId(key).onclick = () => {
    byId(audience).setAttribute("aria-pressed", "false");
    audience = key;
    byId(key).setAttribute("aria-pressed", "true");
    byId("caption").textContent = result?.[key] ?? "";
  };
}
for (const button of exportsList)
  button.onclick = () => {
    try {
      download(button.dataset.kind, project, byId("width").value);
    } catch (error) {
      byId("notice").textContent = error.message;
    }
  };

const file = byId("file");
const paste = byId("paste");
function openImport(text = "") {
  file.value = "";
  paste.value = text;
  byId("problem").textContent = "";
  dialog.showModal();
  paste.focus();
}
byId("open").onclick = () => openImport();
byId("cancel").onclick = () => dialog.close();
file.onchange = () => {
  if (file.files.length) paste.value = "";
};
paste.oninput = () => {
  file.value = "";
};
byId("apply").onclick = async () => {
  const selected = file.files[0];
  try {
    const text = selected ? await selected.text() : paste.value;
    if (!dialog.open || selected !== file.files[0]) return;
    const saved = /\.json$/i.test(selected?.name);
    project = saved
      ? parseProject(text)
      : {
          title: "Measurement",
          unit: "",
          paired: false,
          repeats: false,
          rows: parse(text),
        };
    byId("source").textContent = saved ? "Saved project" : "Imported data";
    showSheet();
    dialog.close();
    byId("title").focus();
  } catch (error) {
    byId("problem").textContent = error.message;
  }
};
showSheet();
