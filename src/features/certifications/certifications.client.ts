import { required } from "../../shared/lib/dom.client.js";
import { previews } from "./internal/previews.client.js";

const pageSize = 3;
const number = (value: number) => String(value).padStart(2, "0");

export function bindCertifications(root: HTMLElement) {
  const list = required(".cert-index", root);
  const rows = [...list.querySelectorAll("a")];
  const viewer = required(".cert-view", root);
  const close = required(".cert-close", viewer);
  const zoom = required<HTMLButtonElement>(".cert-zoom", viewer);
  const stage = required(".cert-stage", viewer);
  const paper = required<HTMLButtonElement>(".cert-paper", stage);
  const image = required("img", paper);
  const fallback = required("a", viewer);
  const pager = required(".cert-pager", root);
  const [previous, next] = pager.querySelectorAll("button");
  const counter = required("strong", pager);
  let current = 0;
  let enlarged = false;
  let request = 0;

  function magnify(on: boolean) {
    enlarged = on;
    for (const button of [zoom, paper]) {
      button.setAttribute("aria-pressed", String(on));
    }
    image.style.transformOrigin = "center";
  }

  async function loadCertificate(row: HTMLAnchorElement, title: string) {
    const active = ++request;
    const preview = previews.find(({ id }) => id === row.dataset.certificate);
    if (!preview) {
      fallback.href = row.href;
      fallback.hidden = false;
      paper.hidden = true;
      zoom.disabled = true;
      stage.setAttribute("aria-busy", "false");
      return;
    }
    stage.setAttribute("aria-busy", "true");
    paper.style.setProperty("--ratio", String(preview.width / preview.height));
    paper.style.setProperty("--preview", `url("data:image/webp;base64,${preview.data}")`);
    paper.hidden = false;
    paper.disabled = true;
    fallback.hidden = true;
    zoom.disabled = true;
    image.alt = title + " certificate for Yushan Fernando";
    image.src = fallback.href = row.href;
    // Another selection or closing the viewer invalidates this decode.
    try {
      await image.decode();
    } catch {
      if (active === request) {
        stage.setAttribute("aria-busy", "false");
        paper.hidden = true;
        fallback.hidden = false;
      }
      return;
    }
    if (active === request) {
      stage.setAttribute("aria-busy", "false");
      paper.disabled = false;
      zoom.disabled = false;
    }
  }

  function show(index: number, detail: boolean) {
    current = index;
    list.hidden = detail;
    viewer.hidden = !detail;
    const step = detail ? 1 : pageSize;
    const start = Math.floor(index / step) * step;
    const end = Math.min(start + step, rows.length);
    magnify(false);
    if (detail) {
      const row = rows[index];
      const title = required(".cert-name", row).textContent;
      const issuer = required(".cert-issuer", row).textContent;
      const date = required(".cert-date", row).textContent;
      required("h2", viewer).textContent = title;
      required("p", viewer).textContent = issuer + " · " + date;
      void loadCertificate(row, title);
    } else {
      request++;
      rows.forEach((row, i) => {
        row.hidden = i < start || i >= end;
      });
    }
    const label = detail ? "certificate" : "certifications";
    previous.setAttribute("aria-label", "Previous " + label);
    next.setAttribute("aria-label", "Next " + label);
    counter.textContent = number(start + 1) + (end > start + 1 ? "–" + number(end) : "");
    pager.style.setProperty("--start", String(start));
    pager.style.setProperty("--length", String(end - start));
  }

  function move(direction: number) {
    const step = viewer.hidden ? pageSize : 1;
    const count = Math.ceil(rows.length / step);
    const page = (Math.floor(current / step) + direction + count) % count;
    const slot = rows.findIndex((row) => row.matches(":focus"));
    show(Math.min(page * step + (current % step), rows.length - 1), !viewer.hidden);
    if (slot >= 0) {
      rows[Math.min(page * step + (slot % step), rows.length - 1)].focus({ preventScroll: true });
    }
  }

  rows.forEach((row, i) => {
    row.onclick = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
        return;
      }
      event.preventDefault();
      show(i, true);
      close.focus({ preventScroll: true });
    };
  });
  close.onclick = () => {
    show(current, false);
    rows[current].focus({ preventScroll: true });
  };
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  zoom.onclick = () => magnify(!enlarged);

  root.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (event.key === "Escape" && !viewer.hidden) {
      if (enlarged) {
        magnify(false);
      } else {
        close.click();
      }
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  });

  // In the magnified view, moving across the paper pans instead of paging.
  function aim(event: MouseEvent) {
    const rect = paper.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    image.style.transformOrigin = `${x * 100}% ${y * 100}%`;
  }
  paper.onclick = (event) => {
    magnify(!enlarged);
    if (enlarged && event.detail) {
      aim(event);
    }
  };
  let start: PointerEvent | undefined;
  let handled = false;
  let afterSwipe = false;
  root.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) {
      return;
    }
    start = event;
    handled = false;
  };
  paper.onpointermove = (event) => {
    if (enlarged) {
      if (start && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 5) {
        handled = true;
      }
      aim(event);
    }
  };
  root.onpointercancel = () => {
    start = undefined;
  };
  root.onpointerup = (event) => {
    if (start?.pointerId !== event.pointerId) {
      return;
    }
    const x = event.clientX - start.clientX;
    const y = event.clientY - start.clientY;
    const duration = event.timeStamp - start.timeStamp;
    start = undefined;
    if (!enlarged && Math.abs(x) > 35 && Math.abs(x) > Math.abs(y)) {
      handled = true;
      afterSwipe = event.pointerType === "touch";
      move(x < 0 ? 1 : -1);
      return;
    }
    // Chromium may suppress the first native click after a touch swipe.
    // Complete that tap on release and ignore a subsequent synthetic click.
    if (afterSwipe && event.pointerType === "touch" && duration < 500 && Math.hypot(x, y) < 10) {
      const path = event.composedPath();
      const control = [...rows, ...root.querySelectorAll("button")].find((el) => path.includes(el));
      if (control) {
        handled = true;
        control.click();
      }
    }
    afterSwipe = false;
  };
  root.addEventListener(
    "click",
    (event) => {
      if (handled && event.detail) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );

  pager.style.setProperty("--total", String(rows.length));
  show(0, false);
  pager.hidden = false;
}
