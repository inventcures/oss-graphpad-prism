// Tiny DOM-free virtual SVG tree builder & XML serializer.
// Guarantees byte-identical publication SVGs across Browser, CLI, and MCP.

export function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const VOID_TAGS = new Set([
  "circle", "rect", "line", "ellipse", "polygon", "polyline", "path", "feColorMatrix",
]);

export function h(tag, attrs = {}, children = []) {
  const kids = Array.isArray(children)
    ? children.filter((c) => c !== null && c !== undefined && c !== false)
    : children !== null && children !== undefined && children !== false
      ? [children]
      : [];
  return { tag, attrs, children: kids };
}

export function renderVNode(node) {
  if (typeof node === "string" || typeof node === "number") return escapeXml(node);
  if (!node || !node.tag) return "";
  const attrStr = Object.entries(node.attrs || {})
    .filter(([, v]) => v !== null && v !== undefined && v !== false)
    .map(([k, v]) => ` ${k}="${escapeXml(v)}"`)
    .join("");
  if (!node.children.length && VOID_TAGS.has(node.tag)) {
    return `<${node.tag}${attrStr}/>`;
  }
  const inner = node.children.map(renderVNode).join("");
  return `<${node.tag}${attrStr}>${inner}</${node.tag}>`;
}

// Privacy sanitizer: strips <title> tooltips, data-unit, data-group, and live CVD filter refs from exported SVGs.
export function stripSvgPrivacy(svgString, { keepTitle = false } = {}) {
  let out = String(svgString ?? "");
  if (!keepTitle) {
    out = out.replace(/<title>[\s\S]*?<\/title>/g, "");
  }
  out = out.replace(/\s+data-unit="[^"]*"/g, "");
  out = out.replace(/\s+data-group="[^"]*"/g, "");
  out = out.replace(/\s+data-row="[^"]*"/g, "");
  out = out.replace(/\s+filter="url\(#fg-cvd-[^"]+\)"/g, "");
  out = out.replace(/<defs id="fg-cvd-defs">[\s\S]*?<\/defs>/g, "");
  return out;
}

// Helvetica/Arial width estimator for DOM-free text fitting & wrapping (minimum readable floor!).
export function estimateTextWidth(text, fontSize = 12, weight = 400) {
  const s = String(text ?? "");
  let w = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if ("iljtI.,:;!| ".includes(ch)) w += 0.28;
    else if ("mwMW%".includes(ch)) w += 0.85;
    else if (ch >= "A" && ch <= "Z") w += 0.67;
    else if (ch >= "0" && ch <= "9") w += 0.56;
    else if ("−–—".includes(ch)) w += 0.56;
    else w += 0.52;
  }
  const boldFactor = weight >= 600 ? 1.07 : 1.0;
  return w * fontSize * boldFactor;
}

export function fitText(text, maxWidth, fontSize = 12, weight = 400, minFontSize = 9.5) {
  const s = String(text ?? "");
  const est = estimateTextWidth(s, fontSize, weight);
  if (est <= maxWidth || maxWidth <= 0) return { text: s, fontSize };
  const scaled = fontSize * (maxWidth / est);
  if (scaled >= minFontSize) return { text: s, fontSize: Number(scaled.toFixed(2)) };
  // Truncate cleanly with ellipsis at minFontSize instead of creating microscopic text
  const ratio = maxWidth / estimateTextWidth(s, minFontSize, weight);
  const keep = Math.max(4, Math.floor(s.length * ratio) - 1);
  return { text: s.slice(0, keep).trimEnd() + "…", fontSize: minFontSize };
}

export function wrapLines(text, maxWidth, fontSize = 12, weight = 400, maxLines = 3) {
  const words = String(text ?? "").split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const cand = cur + " " + words[i];
    if (estimateTextWidth(cand, fontSize, weight) <= maxWidth) {
      cur = cand;
    } else {
      lines.push(cur);
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(" ");
        lines.push(fitText(rest, maxWidth, fontSize, weight, fontSize).text);
        return lines;
      }
      cur = words[i];
    }
  }
  lines.push(cur);
  return lines;
}
