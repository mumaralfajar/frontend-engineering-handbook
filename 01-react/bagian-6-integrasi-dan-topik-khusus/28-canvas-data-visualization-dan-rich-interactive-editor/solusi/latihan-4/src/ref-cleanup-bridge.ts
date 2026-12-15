// File: src/ref-cleanup-bridge.ts
export interface ImperativeWidget {
  destroy(): void;
}

export function bindImperativeWidget(
  mount: (el: HTMLElement) => ImperativeWidget,
): (el: HTMLElement | null) => (() => void) | void {
  return (el) => {
    if (!el) return;
    const instance = mount(el);
    return () => {
      instance.destroy();
    };
  };
}
