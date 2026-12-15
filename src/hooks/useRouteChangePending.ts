import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";

const pathOf = (url: string) => url.split(/[?#]/)[0].toLowerCase();

/**
 * The lowercased path of the page the router is loading, or null. Next keeps the current page on
 * screen until the next page's code has loaded (a second or more in dev), so the dashboard layout
 * uses this to show where the user is going right away. Shallow and query-only changes stay on
 * the same page, so they don't count.
 */
export const useRouteChangePending = () => {
  const router = useRouter();
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const currentPath = useRef(router.asPath);
  currentPath.current = router.asPath;

  useEffect(() => {
    const start = (url: string, { shallow }: { shallow: boolean }) => {
      if (!shallow && pathOf(url) !== pathOf(currentPath.current)) setPendingPath(pathOf(url));
    };
    // A click during a load cancels it: Next emits that routeChangeError before the new start.
    const settle = () => setPendingPath(null);
    router.events.on("routeChangeStart", start);
    router.events.on("routeChangeComplete", settle);
    router.events.on("routeChangeError", settle);
    return () => {
      router.events.off("routeChangeStart", start);
      router.events.off("routeChangeComplete", settle);
      router.events.off("routeChangeError", settle);
    };
  }, [router.events]);

  return pendingPath;
};
