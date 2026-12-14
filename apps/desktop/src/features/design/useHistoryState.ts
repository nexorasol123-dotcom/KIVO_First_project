import { useRef, useState, type Dispatch, type SetStateAction } from "react";
/** Bounded snapshots; frequent typing/drag updates share one undo checkpoint. */
export function useHistoryState<T>(initial: () => T) {
  const [value, setValue] = useState(initial),
    ref = useRef(value),
    past = useRef<T[]>([]),
    future = useRef<T[]>([]),
    last = useRef(0);
  const set: Dispatch<SetStateAction<T>> = (update) => {
    const next =
      typeof update === "function"
        ? (update as (v: T) => T)(ref.current)
        : update;
    if (next === ref.current) return;
    const now = Date.now();
    if (now - last.current > 450) {
      past.current = [...past.current.slice(-39), ref.current];
      last.current = now;
    }
    future.current = [];
    ref.current = next;
    setValue(next);
  };
  const undo = () => {
    const prev = past.current.pop();
    if (prev === undefined) return;
    future.current.push(ref.current);
    ref.current = prev;
    setValue(prev);
    last.current = 0;
  };
  const redo = () => {
    const next = future.current.pop();
    if (next === undefined) return;
    past.current.push(ref.current);
    ref.current = next;
    setValue(next);
    last.current = 0;
  };
  const clear = () => {
    past.current = [];
    future.current = [];
    last.current = 0;
  };
  return [
    value,
    set,
    {
      undo,
      redo,
      clear,
      canUndo: past.current.length > 0,
      canRedo: future.current.length > 0,
    },
  ] as const;
}
