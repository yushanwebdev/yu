import { bindCertifications } from "../features/certifications/certifications.client.js";
import "../features/hero/clock.client.js";
import { coverFlow } from "../features/writing/cover-flow.client.js";
import { required } from "../shared/lib/dom.client.js";

function navigate() {
  const target = location.hash;
  if (target === "#writing") {
    required(target).focus({ preventScroll: true });
  }
  // Keep bookmarks from the portable Signal concept working.
  for (const link of document.querySelectorAll<HTMLAnchorElement>("#writing a.piece:not([target])")) {
    if (target === "#" + link.getAttribute("href")?.slice(0, -1)) {
      location.replace(link.href);
    }
  }
}
addEventListener("hashchange", navigate);
navigate();
coverFlow(required("#writing"));
bindCertifications(required("#certifications"));
