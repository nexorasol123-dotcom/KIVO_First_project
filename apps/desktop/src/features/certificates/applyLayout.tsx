import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import type { CertificateLayout, ElementId } from "./layout";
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
  const child = cloneElement(
    node,
    node.type === "text" && style?.fontSize ? { fontSize: style.fontSize } : {},
    children,
  );
  if (!id) return child;
  const ax = Number(props["data-anchor-x"] ?? props.x ?? 0);
  const ay = Number(props["data-anchor-y"] ?? props.y ?? 0);
  const image = props["data-kind"] === "image";
  return (
    <g
      key={id + String(props["data-follow"] || "")}
      data-edit-id={props["data-element"] ? id : undefined}
      data-edit-follow={props["data-follow"] ? id : undefined}
      data-edit-kind={image ? "image" : "text"}
      transform={`translate(${style?.x || 0} ${style?.y || 0}) translate(${ax} ${ay}) scale(${image ? style?.scale || 1 : 1}) translate(${-ax} ${-ay})`}
    >
      {child}
    </g>
  );
}
