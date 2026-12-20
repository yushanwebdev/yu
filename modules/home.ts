import { coverFlow } from "./cover-flow.js";
import { required } from "./dom.js";
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Colombo",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});
const time = required<HTMLTimeElement>(".place time"),
  hourHand = required<SVGElement>("#hour"),
  minuteHand = required<SVGElement>("#minute"),
  secondHand = required<SVGElement>("#second");
let clockTimer: number | undefined;
function tick() {
  clearTimeout(clockTimer);
  if (document.hidden) {
    return;
  }
  const now = new Date(),
    local = clock.format(now);
  const [hour, minute] = local.split(":").map(Number);
  const seconds = now.getSeconds(),
    minutes = minute + seconds / 60;
  if (time.dateTime !== local) {
    time.dateTime = local;
    time.textContent =
      (hour % 12 || 12) + ":" + String(minute).padStart(2, "0") + (hour < 12 ? " am" : " pm");
  }
  hourHand.setAttribute("transform", "rotate(" + ((hour % 12) * 30 + minutes * 0.5) + " 12 12)");
  minuteHand.setAttribute("transform", "rotate(" + minutes * 6 + " 12 12)");
  secondHand.setAttribute("transform", "rotate(" + seconds * 6 + " 12 12)");
  clockTimer = setTimeout(tick, 1000 - now.getMilliseconds());
}
document.addEventListener("visibilitychange", tick);
tick();
document.documentElement.classList.add("clock-ready");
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
