import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import type { CertificateLayout, ElementId } from "./layout";
import { hasSinhala } from "./sinhala";
function textContent(node: ReactNode): string {
  return typeof node === "string"
    ? node
    : Array.isArray(node)
      ? node.map(textContent).join("")
      : isValidElement<{ children?: ReactNode }>(node)
        ? textContent(node.props.children)
        : "";
}
export function applyLayout(
  node: ReactNode,
  layout: CertificateLayout,
): ReactNode {
  if (!isValidElement<Record<string, unknown>>(node)) return node;
  const props = node.props;
  const children = Children.map(props.children as ReactNode, (child) =>
    applyLayout(child, layout),
  );
  const id = (props["data-element"] || props["data-follow"]) as
    | ElementId
    | undefined;
  const style = id ? layout[id] : undefined;
  const follow =
    props["data-element"] && props["data-follow"]
      ? layout[props["data-follow"] as ElementId]
      : undefined;
  const hidden = style?.hidden || follow?.hidden;
  const child = cloneElement(
    node,
    {
      ...(node.type === "text" && style?.fontSize
        ? { fontSize: style.fontSize }
        : {}),
      ...(node.type === "text" &&
      hasSinhala(textContent(props.children as ReactNode))
        ? { letterSpacing: 0, lang: "si", xmlLang: "si" }
        : {}),
    },
    children,
  );
  if (!id) return child;
  const ax = Number(props["data-anchor-x"] ?? props.x ?? 0);
  const ay = Number(props["data-anchor-y"] ?? props.y ?? 0);
  const image =
    props["data-kind"] === "image" || props["data-kind"] === "design";
  return (
    <g
      key={id + String(props["data-follow"] || "")}
      data-edit-id={props["data-element"] ? id : undefined}
      data-edit-follow={props["data-follow"] ? id : undefined}
      data-edit-kind={props["data-kind"] || "text"}
      data-edit-color={style?.color}
      data-edit-anchor-x={ax}
      data-edit-anchor-y={ay}
      data-edit-hidden={hidden ? "true" : undefined}
      visibility={hidden ? "hidden" : undefined}
      transform={`translate(${(style?.x || 0) + (follow?.x || 0)} ${(style?.y || 0) + (follow?.y || 0)}) translate(${ax} ${ay}) rotate(${style?.rotation || 0}) scale(${image ? style?.scale || 1 : 1}) translate(${-ax} ${-ay})`}
    >
      {style?.color && (
        <style>{`[data-edit-id="${id}"][data-edit-color="${style.color}"] [fill]:not([fill="none"]){fill:${style.color}} [data-edit-id="${id}"][data-edit-color="${style.color}"] [stroke]:not([stroke="none"]){stroke:${style.color}}`}</style>
      )}
      {child}
    </g>
  );
}
