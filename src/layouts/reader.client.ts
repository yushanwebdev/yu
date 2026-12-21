import "../features/reader/progress.client.js";
import { required } from "../shared/lib/dom.client.js";

const root = required(".reader");
if (root.querySelector("ui-dialog .shot")) {
  const { bindPhotos } = await import("../features/photo-viewer/photo-viewer.client.js");
  bindPhotos(root);
}
if (root.querySelector(".spec-text") && typeof YuControls !== "undefined") {
  const { initType } = await import("../features/type-specimen/specimen.client.js");
  initType(root);
  document.documentElement.classList.add("type-ready");
}
