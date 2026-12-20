import { attrs, html } from "#yuweb";
import type { PageContext } from "#yuweb";

// Roles run from left to right. The latest at each company starts selected.
const employers = [
  {
    id: "blott",
    name: "Blott",
    logo: "blott.svg",
    roles: [
      { title: "Frontend Engineer", start: "Dec 2021", end: "Oct 2022" },
      { title: "Senior Frontend Engineer", start: "Nov 2022", end: "Feb 2025" },
      { title: "Associate Tech Lead", start: "Mar 2025", end: "Present" },
    ],
  },
  {
    id: "intervest",
    name: "Intervest",
    logo: "intervest.svg",
    roles: [{ title: "User Interface Engineer", start: "Nov 2020", end: "Nov 2021" }],
  },
  {
    id: "ebeyonds",
    name: "eBEYONDS",
    logo: "ebeyonds.png",
    roles: [
      { title: "Associate Web Developer", start: "Nov 2016", end: "Oct 2018" },
      { title: "Web Developer", start: "Nov 2018", end: "Oct 2020" },
    ],
  },
];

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
