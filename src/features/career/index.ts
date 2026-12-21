import { attrs, html } from "#yuweb";
import type { PageContext } from "#yuweb";

import { employers } from "./employers.ts";

export function titleDial(ctx: PageContext) {
  return html`<section class="block career" aria-label="Career">
    <div class="companies" role="radiogroup" aria-label="Company">
      ${employers.map(
        ({ id, name, logo }, i) => html`
        <label>
          <input type="radio" name="company" value="${id}"${attrs({ checked: i === 0 })}>
          <img src="${ctx.href("/assets/" + logo)}" alt="${name}" loading="lazy">
        </label>`,
      )}
    </div>
    ${employers.map(
      ({ id, name, roles }) => html`
      <div class="career-roles" data-company="${id}" role="group" aria-label="${name} roles">
        ${roles.map(
          ({ title, start, end }, i) => html`
          <label class="milestone">
            <input type="radio" name="${id}-role" value="${title}"${attrs({
              checked: i === roles.length - 1,
              disabled: roles.length === 1,
            })}>
            <span class="career-date">${start}<span class="sr"> to ${end}</span></span>
            <span>${title}</span>
          </label>
          <div class="role-detail">
            <h2>${title}<span aria-hidden="true">.</span></h2>
            <p class="career-date">${start} – ${end}</p>
          </div>`,
        )}
      </div>`,
    )}
  </section>`;
}
