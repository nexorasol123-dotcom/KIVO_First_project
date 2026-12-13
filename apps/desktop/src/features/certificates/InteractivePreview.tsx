import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { CertificateArtwork } from "./CertificateArtwork";
import {
  constrainDelta,
  elementLabels,
  type Bounds,
  type ElementId,
  type ElementLayout,
} from "./layout";
import type { CertificateFields, CertificateTemplate } from "./model";
export interface ElementInspection {
  fontSize: number;
  bounds: Bounds;
}
export function InteractivePreview({
  template,
  fields,
  selected,
  onSelect,
  onEdit,
  onInspect,
  disabled,
  ready,
}: {
  template: CertificateTemplate;
  fields: CertificateFields;
  selected: ElementId | null;
  onSelect: (id: ElementId | null) => void;
  onEdit: (id: ElementId, patch: ElementLayout) => void;
  onInspect: (inspection: ElementInspection | null) => void;
  disabled: boolean;
  ready: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: ElementId;
    pointer: number;
    start: DOMPoint;
    offset: ElementLayout;
    bounds: Bounds;
  } | null>(null);
  const [box, setBox] = useState<Bounds | null>(null);
  function svgPoint(clientX: number, clientY: number) {
    const svg = container.current?.querySelector("svg");
    const matrix = svg?.getScreenCTM();
    return matrix
      ? new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
      : null;
  }
  function elementBounds(id: ElementId) {
    const elements = container.current?.querySelectorAll<SVGGElement>(
      `[data-edit-id="${id}"],[data-edit-follow="${id}"]`,
    );
    if (!elements?.length) return null;
    const rects = [...elements].map((el) => el.getBoundingClientRect());
    const a = svgPoint(
        Math.min(...rects.map((r) => r.left)),
        Math.min(...rects.map((r) => r.top)),
      ),
      b = svgPoint(
        Math.max(...rects.map((r) => r.right)),
        Math.max(...rects.map((r) => r.bottom)),
      );
    return a && b
      ? { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y }
      : null;
  }
  useLayoutEffect(() => {
    function inspect() {
      const root = container.current;
      if (!root || !selected) {
        setBox(null);
        onInspect(null);
        return;
      }
      const element = root.querySelector<SVGGElement>(
        `[data-edit-id="${selected}"]`,
      );
      if (!element) {
        setBox(null);
        onInspect(null);
        return;
      }
      const rect = element.getBoundingClientRect();
      const outer = root.getBoundingClientRect();
      setBox({
        x: rect.left - outer.left,
        y: rect.top - outer.top,
        width: rect.width,
        height: rect.height,
      });
      const bounds = elementBounds(selected);
      if (bounds)
        onInspect({
          fontSize: Number(
            element.querySelector("text")?.getAttribute("font-size") || 0,
          ),
          bounds,
        });
    }
    inspect();
    const observer = new ResizeObserver(inspect);
    if (container.current) observer.observe(container.current);
    window.addEventListener("resize", inspect);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", inspect);
    };
  }, [fields, selected, ready, onInspect]);
  function start(event: PointerEvent<HTMLDivElement>) {
    if (disabled || event.button !== 0) return;
    const element = (event.target as Element).closest<SVGGElement>(
      "[data-edit-id],[data-edit-follow]",
    );
    if (!element) {
      onSelect(null);
      return;
    }
    const id = (element.dataset.editId ||
      element.dataset.editFollow) as ElementId;
    const point = svgPoint(event.clientX, event.clientY);
    const bounds = elementBounds(id);
    if (!point || !bounds) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    onSelect(id);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id,
      pointer: event.pointerId,
      start: point,
      offset: fields.layout[id] || {},
      bounds,
    };
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    const point = svgPoint(event.clientX, event.clientY);
    if (!point) return;
    const portrait = template.orientation === "portrait";
    const delta = constrainDelta(
      point.x - active.start.x,
      point.y - active.start.y,
      active.bounds,
      portrait ? 848 : 1200,
      portrait ? 1200 : 848,
    );
    onEdit(active.id, {
      x: (active.offset.x || 0) + delta.x,
      y: (active.offset.y || 0) + delta.y,
    });
  }
  const si = fields.language === "si";
  return (
    <div
      className={`certificate-canvas is-interactive ${template.orientation === "portrait" ? "is-portrait" : ""} ${disabled ? "is-locked" : ""}`}
      ref={container}
      tabIndex={0}
      role="region"
      aria-label="Interactive certificate canvas"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onKeyDown={(event) => {
        if (!selected || disabled) return;
        if (event.key === "Escape") {
          onSelect(null);
          return;
        }
        const step = event.shiftKey ? 10 : 1;
        const deltas: Record<string, [number, number]> = {
          ArrowLeft: [-step, 0],
          ArrowRight: [step, 0],
          ArrowUp: [0, -step],
          ArrowDown: [0, step],
        };
        if (!deltas[event.key]) return;
        event.preventDefault();
        const bounds = elementBounds(selected);
        if (!bounds) return;
        const portrait = template.orientation === "portrait";
        const delta = constrainDelta(
          ...deltas[event.key],
          bounds,
          portrait ? 848 : 1200,
          portrait ? 1200 : 848,
        );
        onEdit(selected, {
          x: (fields.layout[selected]?.x || 0) + delta.x,
          y: (fields.layout[selected]?.y || 0) + delta.y,
        });
      }}
    >
      <CertificateArtwork template={template} fields={fields} />
      {selected && box && box.width > 0 && (
        <div
          className="certificate-selection"
          aria-hidden="true"
          style={{
            left: box.x - 5,
            top: box.y - 5,
            width: box.width + 10,
            height: box.height + 10,
          }}
        >
          <span>{elementLabels[selected][si ? 1 : 0]}</span>
          <i />
          <i />
          <i />
          <i />
        </div>
      )}
    </div>
  );
}
