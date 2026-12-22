import { html } from "#yuweb";
import { icon } from "../../shared/ui/icons.ts";

export function photoViewer(src: string, name: string, alt: string) {
  const photo = html`<img src="${src}" width="1400" height="933" alt="${alt}" loading="lazy">`;
  return html`<a class="shot fallback" href="${src}">${photo}</a>
      <ui-dialog>
        <ui-dialog-trigger><button type="button" class="shot" aria-label="Enlarge photo of ${name}">
          ${photo}
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6m-6 0 6-6M4 14v6h6m0-6-6 6"/></svg>
        </button></ui-dialog-trigger>
        <ui-dialog-backdrop hidden></ui-dialog-backdrop>
        <ui-dialog-content class="zoom" hidden>
          <img alt=""><div class="photo-caption"><ui-dialog-title>${name}</ui-dialog-title>
          <ui-dialog-close><button aria-label="Close photograph">${icon("close")}</button></ui-dialog-close></div>
        </ui-dialog-content>
      </ui-dialog>`;
}
