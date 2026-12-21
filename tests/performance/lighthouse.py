"""Measure the built site with Lighthouse's mobile and desktop profiles."""
import json
import os
from pathlib import Path
import subprocess

CLI = Path(__file__).parent / "node_modules/lighthouse/cli/index.js"
REPORTS = Path("test-results/lighthouse")
ROUTES = ("/", "/finding-font/", "/tedx-colombo-2025/")
CATEGORIES = ("performance", "accessibility", "best-practices", "seo")
METRICS = ("first-contentful-paint", "largest-contentful-paint", "total-blocking-time",
           "cumulative-layout-shift", "speed-index")


def trace_summary(output):
    """Show the work inside slow renderer tasks, including unattributed browser work."""
    for path in REPORTS.glob(output.name + "-*.trace.json"):
        events = json.loads(path.read_text())["traceEvents"]
        renderers = {(e["pid"], e["tid"]) for e in events
                     if e["name"] == "thread_name" and e["args"]["name"] == "CrRendererMain"}
        slow = [e for e in events if (e["pid"], e["tid"]) in renderers and e.get("dur", 0) > 5000]
        tasks = (e for e in slow if e["name"] == "RunTask")
        for task in sorted(tasks, key=lambda e: -e["dur"])[:5]:
            start = task["ts"]
            work = [e for e in slow if e["tid"] == task["tid"] and e is not task
                    and start <= e["ts"] < start + task["dur"]]
            print(output.name, "main thread", round(task["dur"]/1000), "ms",
                  [(e["name"], round(e["dur"]/1000), e.get("args", {}).get("fileName", ""))
                   for e in sorted(work, key=lambda e: -e["dur"])[:6]])


def measure(origin, route, profile, sample):
    name = f"{route.strip('/') or 'home'}-{profile}-{sample}"
    output = REPORTS / name
    command = [
        "node", str(CLI), origin + route, "--quiet", "--only-categories=" + ",".join(CATEGORIES),
        "--chrome-flags=--headless=new --disable-dev-shm-usage",
        "--save-assets", "--output=html", "--output=json", f"--output-path={output}",
    ]
    if profile == "desktop":
        command.append("--preset=desktop")
    subprocess.run(command, check=True, timeout=180)
    report = json.loads(output.with_suffix(".report.json").read_text())
    categories = report["categories"]
    scores = {key: categories[key]["score"] for key in CATEGORIES}
    if report.get("runtimeError") or None in scores.values() or report["finalDisplayedUrl"] != origin + route:
        raise ValueError(f"Invalid result for {name}: {report.get('runtimeError') or 'check score and URL'}")
    values = [report["audits"][metric]["numericValue"] for metric in METRICS]
    fcp, lcp, tbt, cls, speed = values
    points = {key: round(score * 100) for key, score in scores.items()}
    trace_summary(output)
    warnings = report.get("runWarnings", [])
    for message in warnings:
        print(name, message)
    for key, score in points.items():
        if score == 100:
            continue
        print(f"::warning::{name} {key} scored {score}/100.")
        if key == "performance":
            tasks = report["audits"]["long-tasks"]["details"].get("items", [])
            for task in tasks[:4]:
                print("Long task", task.get("url"), round(task["duration"]), "ms", round(task["startTime"]))
            for audit_id in ("layout-shifts", "lcp-breakdown-insight"):
                for item in report["audits"].get(audit_id, {}).get("details", {}).get("items", [])[:5]:
                    selector = item.get("node", item).get("selector")
                    if selector:
                        print(audit_id, selector)
        for ref in categories[key]["auditRefs"]:
            audit = report["audits"][ref["id"]]
            if ref["weight"] and audit["score"] not in (None, 1):
                print(audit["id"], audit.get("displayValue", ""))
                for item in audit.get("details", {}).get("items", [])[:3]:
                    if "node" in item:
                        print(item["node"].get("selector"))
    cells = " | ".join(str(score) for score in points.values())
    row = (f"| {route} | {profile} | {sample} | {cells} | {fcp:.0f} | {lcp:.0f} | {tbt:.0f} | "
           f"{cls:.3f} | {speed:.0f} | {len(warnings)} |")
    return row, {**points, "warnings": len(warnings)}


def main():
    REPORTS.mkdir(parents=True, exist_ok=True)
    rows = [
        "### Lighthouse",
        "Target 100. Three cold visits per profile. All scores are shown in run order. Timings in milliseconds.",
        "",
        "| Route | Profile | Run | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed index | Warnings |",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    scores = {route: {} for route in ROUTES}
    failures = []
    server = subprocess.Popen(["node", "vendor/yuweb/src/cli.ts", "serve", "--port", "0"],
                              stdout=subprocess.PIPE, text=True)
    try:
        origin = server.stdout.readline().split()[-1].rstrip("/")
        for profile in ("mobile", "desktop"):
            for route in ROUTES:
                visits = scores[route][profile] = []
                for sample in range(1, 4):
                    try:
                        result, points = measure(origin, route, profile, sample)
                        visits.append(points)
                        rows.append(result)
                        print(result, flush=True)
                    except (OSError, subprocess.SubprocessError, ValueError, KeyError) as error:
                        failures.append(f"{profile} {route} run {sample} failed: {error}")
                        rows.append(f"| {route} | {profile} | {sample} | Failed | | | | | | | | | |")
    finally:
        server.terminate()
        server.wait()
    if "GITHUB_STEP_SUMMARY" in os.environ:
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            print(*rows, sep="\n", file=summary)
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            print("scores=" + json.dumps(scores), file=output)
    if failures:
        raise SystemExit("\n".join(failures))


if __name__ == "__main__":
    main()
