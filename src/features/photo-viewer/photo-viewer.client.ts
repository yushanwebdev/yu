import { required } from "../../shared/lib/dom.client.js";

export function bindPhotos(root: HTMLElement) {
  for (const dialog of root.querySelectorAll<HTMLElement>("ui-dialog:has(.shot)")) {
    const original = required<HTMLImageElement>(".shot img", dialog);
    const zoom = required(".zoom", dialog);
    const big = required("img", zoom);
    function showPhoto() {
      big.src = original.src;
      big.alt = original.alt;
    }
    // UI SDK may have opened the dialog while this module was in flight.
    if (!zoom.hidden) {
      showPhoto();
    }
    dialog.addEventListener("openchange", (event) => {
      if (event.detail.value) {
        showPhoto();
      }
    });
  }
}
