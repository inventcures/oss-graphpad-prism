import test from "node:test";
import assert from "node:assert/strict";
import { plot } from "./plot.js";

// Capture the exported nodes without relying on a browser or a layout engine.
class Node {
  children = [];
  attrs = {};
  constructor(tag) {
    this.tag = tag;
  }
  append(node) {
    this.children.push(node);
  }
  setAttribute(key, value) {
    this.attrs[key] = String(value);
  }
}

test("the exported figure identifies units and connects only matched IDs", (t) => {
  t.after(() => {
    delete globalThis.document;
  });
  globalThis.document = {
    createElementNS: (_, tag) => new Node(tag),
    createElement: () => ({
      getContext: () => ({
        measureText: (text) => ({ width: text.length * 8 }),
      }),
    }),
  };
  for (const paired of [true, false]) {
    const groups = [
      {
        name: "Before",
        mean: 2,
        points: [
          { id: "a", value: 1 },
          { id: "b", value: 3 },
        ],
      },
      {
        name: "After",
        mean: 4.5,
        points: [
          { id: paired ? "b" : "c", value: 8 },
          { id: paired ? "a" : "d", value: 1 },
        ],
      },
    ];
    const svg = plot(
      { groups, difference: 2.5, low: -29.2655, high: 34.2655 },
      { paired, title: "Response", unit: "mm" },
    );
    assert.equal(svg.attrs.width, "175mm");
    const points = svg.children.filter((node) => node.tag === "circle");
    assert.match(points[0].children[0].textContent, /a.*1 mm/);
    const changes = points.slice(2);
    assert.deepEqual(
      changes.map((p) => p.children[0].textContent),
      paired ? ["a · Change 0 mm", "b · Change 5 mm"] : [],
    );
    const percent = plot(
      { groups, difference: 2.5, low: -29.2655, high: 34.2655 },
      { paired, title: "Response", unit: "%" },
    );
    assert.match(
      percent.children.find((n) => n.tag === "desc").textContent,
      /After minus Before.*2.5 percentage points/,
    );
    const links = svg.children.filter(
      (node) =>
        node.tag === "line" &&
        ["a", "b"].includes(node.children[0]?.textContent),
    );
    assert.deepEqual(
      links.map(({ attrs }) => attrs.y1 === attrs.y2).sort(),
      paired ? [false, true] : [],
    );
  }
});
