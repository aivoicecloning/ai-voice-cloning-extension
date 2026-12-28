import { useEffect, useEffectEvent, useRef, useState } from "react";

/**
 * A menu that closes on a click outside and on Escape. A window that was opened from it belongs to it: what is done there
 * leaves the menu open. Something inside can keep Escape for itself.
 */
export function useMenu(onClose: () => void) {
  const menuRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const close = () => {
    if (!isOpen) return;
    setIsOpen(false);
    onClose();
  };
  const closeFromOutside = useEffectEvent(close);

  useEffect(() => {
    if (!isOpen) return;
    const menu = menuRef.current!;
    const isInDialog = (target: EventTarget | null) => target instanceof Element && target.closest("dialog") !== null;
    function onClick({ target }: MouseEvent) {
      if (!isInDialog(target) && !menu.contains(target as Node)) closeFromOutside();
    }
    function onKeyDown({ key, target, defaultPrevented }: KeyboardEvent) {
      if (key !== "Escape" || defaultPrevented || isInDialog(target)) return;
      closeFromOutside();
      triggerRef.current!.focus();
    }
    // Before the click is handled: a button that disappears because of it is not in the menu afterwards.
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  return { menuRef, triggerRef, isOpen, open: () => setIsOpen(true), close };
}
