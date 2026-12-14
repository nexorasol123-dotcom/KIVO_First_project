import { CertificateArtwork } from "./CertificateArtwork";
import { useCallback } from "react";
import { DesignViewport } from "../design/DesignViewport";
import {
  designElements,
  scalableElements,
  elementLabels,
  type ElementId,
  type ElementLayout,
} from "./layout";
import type { CertificateFields, CertificateTemplate } from "./model";
import type { ElementInspection } from "../design/DesignViewport";
export type { ElementInspection } from "../design/DesignViewport";
export function InteractivePreview(props: {
  template: CertificateTemplate;
  fields: CertificateFields;
  selected: ElementId | null;
  onSelect: (id: ElementId | null) => void;
  onEdit: (id: ElementId, patch: ElementLayout) => void;
  onInspect: (v: ElementInspection | null) => void;
  onAvailable: (ids: ElementId[]) => void;
  disabled: boolean;
  ready: boolean;
}) {
  const portrait = props.template.orientation === "portrait";
  const available = props.onAvailable;
  const onAvailable = useCallback(
    (ids: string[]) => available(ids as ElementId[]),
    [available],
  );
  return (
    <DesignViewport
      label="Interactive certificate canvas"
      {...props}
      width={portrait ? 848 : 1200}
      height={portrait ? 1200 : 848}
      artwork={
        <CertificateArtwork template={props.template} fields={props.fields} />
      }
      designElements={designElements}
      scalableElements={scalableElements}
      labels={elementLabels}
      onSelect={(id) => props.onSelect(id as ElementId | null)}
      onEdit={(id, p) => props.onEdit(id as ElementId, p)}
      onAvailable={onAvailable}
    />
  );
}
