import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { read, write, errorMessage } from "../lib/api";
import { refreshLibrary } from "../lib/queryClient";
export function useDebounce(value, delay = 350) {
  const [result, setResult] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setResult(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return result;
}
export function useResource(path, params = {}, options = {}) {
  return useQuery({
    queryKey: [path, params],
    queryFn: ({ signal }) => read(path, params, signal),
    enabled: !!path,
    ...options,
  });
}
export function useWrite() {
  return useMutation({
    mutationFn: ({ method = "post", path, data }) => write(method, path, data),
    onSuccess: () => refreshLibrary(),
    onError: (e) => toast.error(errorMessage(e)),
  });
}
export function useFilters(initial = {}) {
  const [filters, setFilters] = useState({ page: 1, limit: 20, ...initial });
  const set = (key, value) =>
    setFilters((old) => ({
      ...old,
      [key]: value,
      page: key === "page" ? value : 1,
    }));
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== "" && v != null),
  );
  return { filters, params, set };
}
