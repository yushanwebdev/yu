import { html } from "#yuweb";
export const icon = (name: "arrow" | "down" | "close") =>
  html`<svg aria-hidden="true" class="ico"><use href="#${name}"/></svg>`;
export const forward = html`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>`;
