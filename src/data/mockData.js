import { useEffect, useState } from "react";
import api from "../services/api";

export function usePlanner(kind,visible=true) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if(!visible)return;
    const controller = new AbortController();
    api.get("/records/" + kind, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted)
          setItems(data.records.map(({ _id, data }) => ({ ...data, id: _id })));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Unable to load records. Reload to retry.");
      })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [kind,visible]);

  async function save(values, id) {
    setBusy(true);
    setError("");
    try {
      const path = "/records/" + kind;
      if (id) {
        const { data } = await api.patch(path + "/" + id, values);
        setItems(rows => rows.map(row => row.id === id ? { ...data.data, id } : row));
      } else {
        const { data } = await api.post(path, values);
        setItems(rows => [{ ...values, id: data.id }, ...rows]);
      }
      return true;
    } catch {
      setError("Unable to save. Check your input and try again.");
      return false;
    } finally { setBusy(false); }
  }
  return { items, busy, error, save };
}

export const networks = { Share2: "X", Users: "LinkedIn", Hash: "Instagram", Globe: "Facebook" };
