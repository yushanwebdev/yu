// Public surface used from the locally bundled UI SDK scripts.
interface HTMLElementTagNameMap {
  "ui-collapsible": HTMLElement & { open: boolean };
  "ui-toggle": HTMLElement & { pressed: boolean };
}

interface HTMLElementEventMap {
  pressedchange: CustomEvent<{ value: boolean }>;
  openchange: CustomEvent<{ value: boolean }>;
}

declare const YuControls: {
  bindDrag(element: HTMLElement, event: PointerEvent, options: {
    cancelOnEscape: boolean;
    onMove(point: { y: number }): void;
    onEnd(event: Event, cancelled: boolean): void;
  }): void;
};
