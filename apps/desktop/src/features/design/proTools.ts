import {
  resizeDocument,
  uid,
  type DesignDocument,
  type DesignNode,
} from "./model";
export type AlignAction =
  | "left"
  | "centerX"
  | "right"
  | "top"
  | "centerY"
  | "bottom"
  | "distributeX"
  | "distributeY";
export function alignNodes(
  nodes: DesignNode[],
  ids: string[],
  action: AlignAction,
  width: number,
  height: number,
): DesignNode[] {
  const picked = nodes.filter(
    (n) => ids.includes(n.id) && !n.locked && !n.hidden,
  );
  if (!picked.length) return nodes;
  const left = Math.min(...picked.map((n) => n.x)),
    right = Math.max(...picked.map((n) => n.x + n.width)),
    top = Math.min(...picked.map((n) => n.y)),
    bottom = Math.max(...picked.map((n) => n.y + n.height));
  const patch = new Map<string, Partial<DesignNode>>();
  if (action === "distributeX" || action === "distributeY") {
    if (picked.length < 3) return nodes;
    const horizontal = action === "distributeX",
      sorted = [...picked].sort((a, b) => (horizontal ? a.x - b.x : a.y - b.y)),
      total = sorted.reduce((s, n) => s + (horizontal ? n.width : n.height), 0),
      gap =
        ((horizontal ? right - left : bottom - top) - total) /
        (sorted.length - 1);
    let cursor = horizontal ? left : top;
    for (const n of sorted) {
      patch.set(n.id, horizontal ? { x: cursor } : { y: cursor });
      cursor += (horizontal ? n.width : n.height) + gap;
    }
  } else
    for (const n of picked) {
      const single = picked.length === 1;
      patch.set(
        n.id,
        action === "left"
          ? { x: single ? 0 : left }
          : action === "right"
            ? { x: (single ? width : right) - n.width }
            : action === "centerX"
              ? { x: ((single ? width : left + right) - n.width) / 2 }
              : action === "top"
                ? { y: single ? 0 : top }
                : action === "bottom"
                  ? { y: (single ? height : bottom) - n.height }
                  : { y: ((single ? height : top + bottom) - n.height) / 2 },
      );
    }
  return nodes.map((n) => (patch.has(n.id) ? { ...n, ...patch.get(n.id) } : n));
}
export const brandPalettes = [
  {
    name: "Midnight gold",
    background: "#171b24",
    primary: "#d0ae65",
    text: "#fff8e7",
  },
  {
    name: "Ocean electric",
    background: "#092c48",
    primary: "#36d7e0",
    text: "#f2fcff",
  },
  {
    name: "Rose studio",
    background: "#f7e8e5",
    primary: "#a54e69",
    text: "#422d36",
  },
  {
    name: "Forest linen",
    background: "#183f35",
    primary: "#d8d8ad",
    text: "#fffced",
  },
  {
    name: "Cobalt pop",
    background: "#273cbd",
    primary: "#ffdd70",
    text: "#ffffff",
  },
];
export interface BrandKit {
  name: string;
  background: string;
  primary: string;
  text: string;
  font: string;
  business: string;
  contact: string;
}
export function applyBrand(doc: DesignDocument, kit: BrandKit): DesignDocument {
  return {
    ...doc,
    background: kit.background,
    gradient: "",
    facts: {
      ...doc.facts,
      business: kit.business || doc.facts.business,
      contact: kit.contact || doc.facts.contact,
    },
    pages: doc.pages.map((p) => ({
      ...p,
      nodes: p.nodes.map((n) => {
        if (n.type === "image" || n.locked) return n;
        const text = n.type === "text";
        return {
          ...n,
          fill: text
            ? ["Badge label", "Call to action"].includes(n.name)
              ? kit.background
              : kit.text
            : kit.primary,
          gradient: undefined,
          font: text ? kit.font : n.font,
          ...(n.name === "Business name" && kit.business
            ? { text: kit.business }
            : n.name === "Contact details" && kit.contact
              ? { text: kit.contact }
              : {}),
        };
      }),
    })),
  };
}
export const campaignSizes = [
  { name: "Square post", width: 1080, height: 1080 },
  { name: "Portrait post", width: 1080, height: 1350 },
  { name: "Story / status", width: 1080, height: 1920 },
  { name: "Facebook cover", width: 820, height: 312 },
];
export function campaignVariant(
  doc: DesignDocument,
  index: number,
): DesignDocument {
  const size = campaignSizes[index];
  if (!size) throw new Error("Unknown campaign size");
  const d = resizeDocument(doc, size.width, size.height, true);
  return {
    ...d,
    id: uid(),
    name: `${doc.name.slice(0, 70)} · ${size.name}`,
    savedAt: new Date().toISOString(),
  };
}
export function preflight(doc: DesignDocument, page: number): string[] {
  const warnings: string[] = [];
  for (const n of doc.pages[page].nodes) {
    if (n.hidden) continue;
    if (n.type === "image" && !n.src)
      warnings.push(`${n.name}: add your photo/product.`);
    if (
      n.x < 0 ||
      n.y < 0 ||
      n.x + n.width > doc.width ||
      n.y + n.height > doc.height
    )
      warnings.push(
        `${n.name}: extends past the canvas; check intentional cropping.`,
      );
    if (n.type === "text" && n.fontSize < 14)
      warnings.push(`${n.name}: small text may be hard to read on mobile.`);
  }
  if (!doc.facts.business.trim())
    warnings.push("Add your business name in Offer facts.");
  if (!doc.facts.contact.trim())
    warnings.push("Add contact details or a website in Offer facts.");
  return warnings;
}
