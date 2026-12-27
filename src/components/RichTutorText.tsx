import React from "react";
import { Download } from "lucide-react";

interface RichTutorTextProps {
  text: string;
}

const ALLOWED_SVG_TAGS = new Set([
  "svg",
  "g",
  "path",
  "circle",
  "ellipse",
  "rect",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "defs",
  "marker",
]);

const ALLOWED_SVG_ATTRS = new Set([
  "viewbox",
  "width",
  "height",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "d",
  "points",
  "fill",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
  "fill-opacity",
  "stroke-opacity",
  "font-size",
  "font-weight",
  "font-family",
  "text-anchor",
  "dominant-baseline",
  "transform",
  "id",
  "marker-end",
  "marker-start",
  "markerwidth",
  "markerheight",
  "refx",
  "refy",
  "orient",
  "dx",
  "dy",
]);

const ATTR_REACT_NAME: Record<string, string> = {
  viewbox: "viewBox",
  "stroke-width": "strokeWidth",
  "stroke-dasharray": "strokeDasharray",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "fill-opacity": "fillOpacity",
  "stroke-opacity": "strokeOpacity",
  "font-size": "fontSize",
  "font-weight": "fontWeight",
  "font-family": "fontFamily",
  "text-anchor": "textAnchor",
  "dominant-baseline": "dominantBaseline",
  "marker-end": "markerEnd",
  "marker-start": "markerStart",
  markerwidth: "markerWidth",
  markerheight: "markerHeight",
  refx: "refX",
  refy: "refY",
};

function isSafeAttrValue(value: string): boolean {
  const lower = value.toLowerCase();
  if (lower.includes("javascript:") || lower.includes("data:") || lower.includes("expression(")) {
    return false;
  }
  if (/url\s*\(\s*['"]?\s*(?!#)/.test(lower)) {
    return false;
  }
  return true;
}

function buildSafeSvgElement(node: Element, key: string): React.ReactElement | null {
  const tag = node.tagName.toLowerCase();
  if (!ALLOWED_SVG_TAGS.has(tag)) {
    return null;
  }

  const props: Record<string, unknown> = { key };
  for (const attr of Array.from(node.attributes)) {
    const rawName = attr.name.toLowerCase();
    if (rawName.startsWith("on") || !ALLOWED_SVG_ATTRS.has(rawName)) {
      continue;
    }
    if (!isSafeAttrValue(attr.value)) {
      continue;
    }
    const reactName = ATTR_REACT_NAME[rawName] || rawName;
    props[reactName] = attr.value;
  }

  if (tag === "svg") {
    props.className = "w-full h-auto max-h-[280px] block";
    props.role = "img";
    props.preserveAspectRatio = "xMidYMid meet";
    if (!props.viewBox) {
      props.viewBox = "0 0 420 220";
    }
  }

  const children: React.ReactNode[] = [];
  node.childNodes.forEach((child, idx) => {
    if (child.nodeType === Node.TEXT_NODE) {
      const content = child.textContent;
      if (content && content.trim().length > 0) {
        children.push(content);
      }
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const safeChild = buildSafeSvgElement(child as Element, `${key}-${idx}`);
      if (safeChild) children.push(safeChild);
    }
  });

  return React.createElement(tag, props, children.length > 0 ? children : undefined);
}

const SafeSvgDiagram: React.FC<{ rawSvg: string; index: number }> = ({ rawSvg, index }) => {
  const parsed = React.useMemo(() => {
    if (typeof DOMParser === "undefined") return null;
    try {
      const trimmed = rawSvg.trim();
      if (!trimmed.toLowerCase().includes("<svg")) return null;
      const doc = new DOMParser().parseFromString(trimmed, "image/svg+xml");
      if (doc.querySelector("parsererror")) return null;
      const root = doc.documentElement;
      if (!root || root.tagName.toLowerCase() !== "svg") return null;
      const element = buildSafeSvgElement(root, `svg-diagram-${index}`);
      if (!element) return null;
      const serialized = new XMLSerializer().serializeToString(root);
      return { element, serialized };
    } catch {
      return null;
    }
  }, [rawSvg, index]);

  if (!parsed) return null;

  const handleDownload = () => {
    try {
      const blob = new Blob([parsed.serialized], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `medistudy-diagram-${index + 1}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // Ignore download errors on restricted browsers
    }
  };

  return (
    <figure className="my-3 rounded-xl border border-[#cde3d7] bg-white overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[#e7f1ec] bg-[#f8fcfa] flex items-center justify-between gap-2">
        <figcaption className="text-xs font-semibold text-[#0a5f41]">
          Labelled Study Diagram
        </figcaption>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#4b675b] hover:text-[#0a5f41] px-2 py-0.5 rounded hover:bg-[#e5f0ea] transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Save</span>
        </button>
      </div>
      <div className="p-3 sm:p-4 flex items-center justify-center bg-white">
        {parsed.element}
      </div>
    </figure>
  );
};

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`${keyPrefix}-b-${tokenIdx}`} className="font-semibold text-[#10251c]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${tokenIdx}`}
          className="font-mono text-[0.9em] bg-[#edf8f2] text-[#084a33] px-1.5 py-0.5 rounded"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={`${keyPrefix}-i-${tokenIdx}`} className="italic text-[#1e3d30]">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = tokenRegex.lastIndex;
    tokenIdx += 1;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts;
}

function renderMarkdownProse(text: string, blockKey: string): React.ReactNode {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^#{1,3}\s+/.test(trimmed)) {
      const headingText = trimmed.replace(/^#{1,3}\s+/, "");
      blocks.push(
        <h4
          key={`${blockKey}-h-${i}`}
          className="font-display text-[15px] font-semibold text-[#0a5f41] pt-2 first:pt-0"
        >
          {renderInline(headingText, `${blockKey}-h-${i}`)}
        </h4>
      );
      i += 1;
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: React.ReactNode[] = [];
      const startIdx = i;
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        const content = lines[i].trim().replace(/^[-*•]\s+/, "");
        items.push(
          <li key={`${blockKey}-ul-${i}`} className="leading-relaxed">
            {renderInline(content, `${blockKey}-ul-${i}`)}
          </li>
        );
        i += 1;
      }
      blocks.push(
        <ul
          key={`${blockKey}-ul-grp-${startIdx}`}
          className="list-disc pl-5 space-y-1.5 text-[15px] text-[#1c352a]"
        >
          {items}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: React.ReactNode[] = [];
      const startIdx = i;
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const content = lines[i].trim().replace(/^\d+\.\s+/, "");
        items.push(
          <li key={`${blockKey}-ol-${i}`} className="leading-relaxed">
            {renderInline(content, `${blockKey}-ol-${i}`)}
          </li>
        );
        i += 1;
      }
      blocks.push(
        <ol
          key={`${blockKey}-ol-grp-${startIdx}`}
          className="list-decimal pl-5 space-y-1.5 text-[15px] text-[#1c352a]"
        >
          {items}
        </ol>
      );
      continue;
    }

    if (/^-{3,}$/.test(trimmed)) {
      blocks.push(<hr key={`${blockKey}-hr-${i}`} className="border-[#d8e7df] my-2" />);
      i += 1;
      continue;
    }

    const paraLines: string[] = [trimmed];
    const pStart = i;
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^#{1,3}\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^-{3,}$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }

    blocks.push(
      <p key={`${blockKey}-p-${pStart}`} className="text-[15px] leading-[1.68] text-[#1c352a]">
        {paraLines.map((pl, idx) => (
          <React.Fragment key={`${blockKey}-pl-${pStart}-${idx}`}>
            {idx > 0 && <br />}
            {renderInline(pl, `${blockKey}-p-${pStart}-${idx}`)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-2.5">{blocks}</div>;
}

export const RichTutorText: React.FC<RichTutorTextProps> = ({ text }) => {
  const segments: Array<{ type: "text" | "svg"; content: string }> = [];
  const svgBlockRegex = /```svg\s*([\s\S]*?)```/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;

  while ((match = svgBlockRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", content: text.slice(lastIndex, match.index) });
    }
    segments.push({ type: "svg", content: match[1] });
    lastIndex = svgBlockRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ type: "text", content: text.slice(lastIndex) });
  }

  let svgCounter = 0;

  return (
    <div className="space-y-3">
      {segments.map((seg, idx) => {
        if (seg.type === "svg") {
          const currentIdx = svgCounter;
          svgCounter += 1;
          return (
            <SafeSvgDiagram
              key={`svg-${idx}`}
              rawSvg={seg.content}
              index={currentIdx}
            />
          );
        }
        if (!seg.content.trim()) return null;
        return (
          <React.Fragment key={`txt-${idx}`}>
            {renderMarkdownProse(seg.content, `seg-${idx}`)}
          </React.Fragment>
        );
      })}
    </div>
  );
};
