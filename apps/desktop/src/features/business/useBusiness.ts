import { useEffect, useState } from "react";
import { emptyBusiness } from "../../../electron/business-domain.mjs";
import { readBusiness } from "./storage";
export function useBusiness() {
  const [state, setState] = useState(emptyBusiness),
    [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    const load = () =>
      void readBusiness()
        .then((s) => {
          if (alive) {
            setState(s);
            setError("");
          }
        })
        .catch((e) => {
          if (alive) setError(String(e.message));
        });
    load();
    window.addEventListener("printflow-business-updated", load);
    return () => {
      alive = false;
      window.removeEventListener("printflow-business-updated", load);
    };
  }, []);
  return { state, error };
}
