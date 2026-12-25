import { useEffect } from "react";

const APP_NAME = "뭉치로그";

/** Names the browser tab, and what a screen reader announces for the page. */
export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} · ${APP_NAME}`;
    return () => {
      document.title = APP_NAME;
    };
  }, [title]);
}
