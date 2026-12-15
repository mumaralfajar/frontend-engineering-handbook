// File: src/use-disclosure.ts
import { useId, useState } from 'react';

export function useDisclosure(defaultOpen = false) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const panelId = useId();

  const open = () => setIsOpen(true);
  const close = () => setIsOpen(false);
  const toggle = () => setIsOpen((prev) => !prev);

  return {
    isOpen,
    open,
    close,
    toggle,
    getTriggerProps: () => ({
      'aria-expanded': isOpen,
      'aria-controls': panelId,
      onClick: toggle,
    }),
    getPanelProps: () => ({
      id: panelId,
      hidden: !isOpen,
    }),
  };
}
