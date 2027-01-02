import { useEffect } from "react";
import { useMatches } from "react-router-dom";

const APP_TITLE = "Xilas Learning";

export function usePageTitle(title?: string | null) {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} · ${APP_TITLE}`;
  }, [title]);
}

interface RouteHandle {
  title?: string;
}

export function RouteTitle() {
  const matches = useMatches();
  let pageTitle: string | undefined;

  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const handle = matches[i]?.handle as RouteHandle | undefined;
    if (handle?.title) {
      pageTitle = handle.title;
      break;
    }
  }

  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} · ${APP_TITLE}` : APP_TITLE;
  }, [pageTitle]);

  return null;
}
