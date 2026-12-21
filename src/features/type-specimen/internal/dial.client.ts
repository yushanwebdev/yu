// Percentages are shared by the drag gesture, keyboard and type specimen.
export function percent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function dialKey(value: number, key: string): number | undefined {
  switch (key) {
    case "Home":
      return 0;
    case "End":
      return 100;
    case "ArrowUp":
    case "ArrowRight":
      return percent(value + 1);
    case "ArrowDown":
    case "ArrowLeft":
      return percent(value - 1);
    case "PageUp":
      return percent(value + 10);
    case "PageDown":
      return percent(value - 10);
    default:
      return undefined;
  }
}
