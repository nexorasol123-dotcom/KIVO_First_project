import {
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";

import {
  constrainDelta,
  constrainDesignDelta,
  type Bounds,
  type ElementLayout,
} from "../certificates/layout";
type ElementId = string;
type PreviewFields = {
  layout: Record<string, ElementLayout | undefined>;
  language?: string;
};
type PreviewTemplate = { orientation?: string };
export interface ElementInspection {
  fontSize: number;
  bounds: Bounds;
}
export function DesignViewport({
  template,
  fields,
  artwork,
  width,
  height,
  scalableElements,
  designElements,
  labels,
  selected,
  onSelect,
  onEdit,
  onInspect,
  onAvailable,
  disabled,
  ready,
  onGestureEnd,
  label = "Interactive design canvas",
}: {
  template: PreviewTemplate;
  fields: PreviewFields;
  artwork: ReactNode;
  width: number;
  height: number;
  scalableElements: readonly string[];
  designElements: readonly string[];
  labels: Record<string, [string, string]>;
  selected: ElementId | null;
  onSelect: (id: ElementId | null) => void;
  onEdit: (id: ElementId, patch: ElementLayout) => void;
  onInspect: (inspection: ElementInspection | null) => void;
  onAvailable: (ids: ElementId[]) => void;
  disabled: boolean;
  ready: boolean;
  onGestureEnd?: () => void;
  label?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: ElementId;
    pointer: number;
    start: DOMPoint;
    offset: ElementLayout;
    bounds: Bounds;
    resize?: { pivot: DOMPoint; distance: number };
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
      if (root)
        onAvailable([
          ...new Set(
            [...root.querySelectorAll<SVGGElement>("[data-edit-id]")].map(
              (el) => el.dataset.editId as ElementId,
            ),
          ),
        ]);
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
      const paper = root.querySelector("svg")?.getBoundingClientRect() || rect;
      const left = Math.max(rect.left, paper.left),
        top = Math.max(rect.top, paper.top),
        right = Math.min(rect.right, paper.right),
        bottom = Math.min(rect.bottom, paper.bottom);
      setBox({
        x: left - outer.left,
        y: top - outer.top,
        width: Math.max(0, right - left),
        height: Math.max(0, bottom - top),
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
  }, [fields, selected, ready, onInspect, onAvailable, width, height]);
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
    if (element.dataset.editLocked === "true") return;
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
    if (active.resize) {
      const radius = Math.hypot(
        point.x - active.resize.pivot.x,
        point.y - active.resize.pivot.y,
      );
      onEdit(active.id, {
        scale: Math.max(
          0.2,
          Math.min(
            3,
            ((active.offset.scale || 1) * radius) / active.resize.distance,
          ),
        ),
      });
      return;
    }

    const delta = (
      designElements.includes(active.id) ? constrainDesignDelta : constrainDelta
    )(
      point.x - active.start.x,
      point.y - active.start.y,
      active.bounds,
      width,
      height,
    );
    onEdit(active.id, {
      x: (active.offset.x || 0) + delta.x,
      y: (active.offset.y || 0) + delta.y,
    });
  }
  function startResize(event: PointerEvent<HTMLElement>) {
    if (!selected || disabled || !scalableElements.includes(selected)) return;
    event.preventDefault();
    event.stopPropagation();
    const root = container.current;
    const element = root?.querySelector<SVGGElement>(
      `[data-edit-id="${selected}"]`,
    );
    const matrix = element?.getScreenCTM();
    const start = svgPoint(event.clientX, event.clientY);
    const bounds = elementBounds(selected);
    if (!root || !element || !matrix || !start || !bounds) return;
    const anchor = new DOMPoint(
      Number(element.dataset.editAnchorX || 0),
      Number(element.dataset.editAnchorY || 0),
    ).matrixTransform(matrix);
    const pivot = svgPoint(anchor.x, anchor.y);
    if (!pivot) return;
    root.focus({ preventScroll: true });
    root.setPointerCapture(event.pointerId);
    drag.current = {
      id: selected,
      pointer: event.pointerId,
      start,
      offset: fields.layout[selected] || {},
      bounds,
      resize: {
        pivot,
        distance: Math.max(1, Math.hypot(start.x - pivot.x, start.y - pivot.y)),
      },
    };
  }
  const si = fields.language === "si";
  return (
    <div
      className={`certificate-canvas is-interactive ${template.orientation === "portrait" ? "is-portrait" : ""} ${disabled ? "is-locked" : ""}`}
      ref={container}
      tabIndex={0}
      role="region"
      aria-label={label}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={() => {
        drag.current = null;
        onGestureEnd?.();
      }}
      onPointerCancel={() => {
        drag.current = null;
        onGestureEnd?.();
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

        const delta = (
          designElements.includes(selected)
            ? constrainDesignDelta
            : constrainDelta
        )(...deltas[event.key], bounds, width, height);
        onEdit(selected, {
          x: (fields.layout[selected]?.x || 0) + delta.x,
          y: (fields.layout[selected]?.y || 0) + delta.y,
        });
      }}
    >
      {artwork}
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
          <span>{labels[selected]?.[si ? 1 : 0] || selected}</span>
          {scalableElements.includes(selected) && (
            <>
              <i onPointerDown={startResize} />
              <i onPointerDown={startResize} />
              <i onPointerDown={startResize} />
              <i onPointerDown={startResize} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
