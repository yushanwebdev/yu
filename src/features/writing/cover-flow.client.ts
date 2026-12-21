import { required } from "../../shared/lib/dom.client.js";

// Enhance the existing article links. Keep the same artwork and destinations
// in both layouts, including the new-tab behaviour of the guest post.
export function coverFlow(root: HTMLElement) {
  const articles = [...root.querySelectorAll<HTMLElement>("article[data-type=writing]")];
  const links = articles.map((article) => required<HTMLAnchorElement>("a.piece", article));
  if (links.length < 3) {
    return;
  }
  const stage = required(".covers", root);
  const previous = required<HTMLButtonElement>(".previous", root);
  const next = required<HTMLButtonElement>(".next", root);
  const meter = required(".position", root);
  const count = links.length;
  let current = 0;
  let steps = 0;
  let handled = false;

  const cards = links.map((link, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.setAttribute("aria-label", required(".title", link).textContent.trim());
    card.append(required(".cover", link));
    card.onclick = (event) => {
      // Ignore a synthesized click after a gesture, preserving keyboard activation.
      if (handled && event.detail) {
        return;
      }
      if (current === index) {
        link.click();
      } else {
        select(index);
      }
    };
    stage.append(card);
    return card;
  });

  function select(index: number) {
    // Keep the angle continuous across the last/first boundary. In a deck
    // of three, the wrapping card must take the rear arc between the sides.
    const delta = (index - current + count) % count;
    steps += delta === count - 1 ? -1 : delta;
    current = (index + count) % count;
    cards.forEach((card, i) => {
      const offset = (i - current + count) % count;
      const pos = offset === count - 1 ? -1 : offset;
      card.hidden = pos > 1;
      card.style.setProperty("--orbit", (count === 3 ? i - steps : pos) * 120 + "deg");
      card.dataset.pos = String(pos);
      card.setAttribute("aria-pressed", String(pos === 0));
      articles[i].hidden = pos !== 0;
    });
    meter.style.setProperty("--position", String(current));
  }

  previous.onclick = () => select(current - 1);
  next.onclick = () => select(current + 1);
  root.addEventListener("keydown", (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) {
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    const onCover = stage.contains(document.activeElement);
    const onTitle = document.activeElement === links[current];
    select(current + (event.key === "ArrowRight" ? 1 : -1));
    if (onCover) {
      cards[current].focus({ preventScroll: true });
    }
    if (onTitle) {
      links[current].focus({ preventScroll: true });
    }
  });

  // Capture on the pressed cover so a swipe may leave its bounds. Vertical gestures
  // stay with the page and cancel the pointer instead of advancing the deck.
  let start: PointerEvent | undefined;
  stage.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) {
      return;
    }
    handled = false;
    start = event;
    event.target.setPointerCapture(event.pointerId);
  };
  stage.onpointercancel = () => {
    start = undefined;
  };
  stage.onpointerup = (event) => {
    if (!start || start.pointerId !== event.pointerId) {
      return;
    }
    const x = event.clientX - start.clientX;
    const y = event.clientY - start.clientY;
    const duration = event.timeStamp - start.timeStamp;
    start = undefined;
    if (Math.abs(x) > 35 && Math.abs(x) > Math.abs(y)) {
      handled = true;
      select(current + (x < 0 ? 1 : -1));
    } else if (event.pointerType === "touch") {
      // Chromium can suppress the click immediately after a swipe. Complete
      // short stationary taps here, without opening on a drag or long press.
      handled = true;
      if (duration < 500 && Math.hypot(x, y) < 10 && event.target instanceof HTMLButtonElement) {
        event.target.click();
      }
    }
  };

  meter.style.setProperty("--count", String(count));
  // Match the outgoing article on the capsule link and on a cold history restore.
  const from = document.documentElement.dataset.returnStory;
  const index = links.findIndex((link) => link.pathname === from);
  select(Math.max(0, index));
  root.classList.add("flow");
}
