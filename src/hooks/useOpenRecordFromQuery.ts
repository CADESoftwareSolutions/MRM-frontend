import { useEffect, useRef } from "react";
import { useRouter } from "next/router";

/**
 * Opens the record named by `?id=` (the Documents page links here that way) once the list has
 * loaded, then drops `id` from the address so Back to list or a refresh doesn't reopen it.
 */
export const useOpenRecordFromQuery = <T extends { id?: unknown }>(
  items: T[],
  loading: boolean,
  open: (item: T) => void,
) => {
  const router = useRouter();
  const handled = useRef<string | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const raw = router.query.id;
  const id = Array.isArray(raw) ? raw[0] : raw;

  useEffect(() => {
    if (!router.isReady || !id || loading || handled.current === id) return;
    handled.current = id;
    const item = items.find((candidate) => String(candidate.id) === id);
    if (item) openRef.current(item);

    // The page's real pathname keeps this a shallow same-page update; `as` keeps the rewritten address.
    const query = { ...router.query };
    delete query.id;
    const [path, search = ""] = router.asPath.split("?");
    const params = new URLSearchParams(search);
    params.delete("id");
    const rest = params.toString();
    void router.replace({ pathname: router.pathname, query }, rest ? `${path}?${rest}` : path, { shallow: true });
  }, [router, id, loading, items]);
};
