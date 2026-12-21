import { required } from "../../shared/lib/dom.client.js";
// Sri Lanka observes UTC+05:30 year-round. Work in UTC so the device's
// local time zone and DST cannot affect the dial or the midnight rollover.
const colomboOffsetMs = 330 * 60_000;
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
  const now = new Date(Date.now() + colomboOffsetMs);
  const hour = now.getUTCHours();
  const minute = now.getUTCMinutes();
  const local = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
  const seconds = now.getUTCSeconds(),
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
