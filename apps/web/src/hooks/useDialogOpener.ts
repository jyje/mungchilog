import { useCallback, useRef } from "react";

/**
 * Returns focus to the control that led to a dialog opened from a menu.
 *
 * Radix gives focus back to whatever was focused when the dialog mounted. For
 * a dialog opened by a menu item that is the item itself, which is gone by the
 * time the dialog closes, so focus fell to <body> and a keyboard or
 * screen-reader user restarted from the top of the page. Falls back to the main
 * landmark when the control no longer exists, e.g. after deleting its row.
 */
export function useDialogOpener() {
  const opener = useRef<HTMLButtonElement>(null);
  /** Pass as the trigger's `ref`, or call it when one dialog serves many triggers. */
  const setOpener = useCallback((node: HTMLButtonElement | null) => { opener.current = node; }, []);
  return {
    setOpener,
    onCloseAutoFocus(event: Event) {
      event.preventDefault();
      const target = opener.current?.isConnected ? opener.current : document.getElementById("main");
      target?.focus();
    },
  };
}
