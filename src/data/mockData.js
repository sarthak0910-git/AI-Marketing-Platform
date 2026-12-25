import { useEffect, useState } from "react";
import api from "../services/api";

// Keep the original preview for accounts with no saved items.
export function useSavedItems(kind, preview) {
  const [items, setItems] = useState(preview);
  useEffect(() => {
    const controller = new AbortController();
    api.get("/records/" + kind, { signal: controller.signal })
      .then(({ data }) => {
        if (data.records.length && !controller.signal.aborted) {
          setItems(data.records.map(({ _id, data }) => ({ ...data, id: _id })));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) console.warn("Unable to load saved " + kind);
      });
    return () => controller.abort();
  }, [kind, preview]);
  return items;
}
