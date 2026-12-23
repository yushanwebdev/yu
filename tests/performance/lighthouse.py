"""Measure the built site with Lighthouse's mobile and desktop profiles."""
import json
import os
from pathlib import Path
from statistics import median
import subprocess
from tempfile import TemporaryDirectory
from shutil import which

CLI = Path(__file__).parent / "node_modules/lighthouse/cli/index.js"
REPORTS = Path("test-results/lighthouse")
ROUTES = ("/", "/finding-font/", "/tedx-colombo-2025/", "/design/")
VISITS = 5
TBT_BUDGET = 50
PROFILES = ("mobile", "desktop")
CATEGORIES = ("performance", "accessibility", "best-practices", "seo")
METRICS = ("first-contentful-paint", "largest-contentful-paint", "total-blocking-time",
           "cumulative-layout-shift", "speed-index")


def preflight():
    """Start Chrome once without contacting the site or sharing its profile."""
    chrome = os.getenv("CHROME_PATH") or which("google-chrome") or which("chromium")
    if not chrome:
        return  # Let Lighthouse discover other platform-specific installations.
    with TemporaryDirectory() as profile:
        subprocess.run([chrome, "--headless=new", "--disable-dev-shm-usage",
                        "--disable-background-networking", "--no-first-run",
                        f"--user-data-dir={profile}", "--dump-dom", "about:blank"],
                       stdout=subprocess.DEVNULL, check=True, timeout=60)


def schedule():
    # Interleave profiles and rotate the first page on every round.
    for index in range(VISITS):
        for route in ROUTES[index % len(ROUTES):] + ROUTES[:index % len(ROUTES)]:
            for profile in PROFILES:
                yield route, profile, index + 1


def budget_failure(visits):
    if len(visits) != VISITS:
        return "incomplete measurements"
    value = median(visit["tbt"] for visit in visits)
    if value > TBT_BUDGET:
        return f"median TBT {value:.2f} ms exceeds {TBT_BUDGET} ms"
    return None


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
            # The elapsed/CPU difference includes waits and preemption.
            cpu = f"{task['tdur']/1000:.1f} ms" if "tdur" in task else "unknown"
            print(output.name, "main thread", round(task["dur"]/1000), "ms", "thread CPU", cpu,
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
    if tbt > TBT_BUDGET:
        print(f"::warning::{name} TBT {tbt:.2f} ms exceeds {TBT_BUDGET} ms.")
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
    row = (f"| {route} | {profile} | {sample} | {cells} | {fcp:.0f} | {lcp:.0f} | {tbt:.2f} | "
           f"{cls:.3f} | {speed:.0f} | {len(warnings)} | {report['environment']['benchmarkIndex']:.0f} |")
    return row, {**points, "warnings": len(warnings), "tbt": tbt}


def main():
    REPORTS.mkdir(parents=True, exist_ok=True)
    rows = [
        "### Lighthouse",
        f"Target 100. {VISITS} cold visits per profile. Median TBT budget {TBT_BUDGET} ms per page and profile.",
        "Timings in milliseconds. Benchmark is Lighthouse’s CPU speed index.",
        "",
        "| Route | Profile | Run | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed index | Warnings | Benchmark |",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    scores = {route: {profile: [] for profile in PROFILES} for route in ROUTES}
    failures = []
    preflight()
    server = subprocess.Popen(["node", "vendor/yuweb/src/cli.ts", "serve", "--port", "0"],
                              stdout=subprocess.PIPE, text=True)
    try:
        origin = server.stdout.readline().split()[-1].rstrip("/")
        for route, profile, sample in schedule():
            try:
                result, points = measure(origin, route, profile, sample)
                scores[route][profile].append(points)
                rows.append(result)
            except (OSError, subprocess.SubprocessError, ValueError, KeyError) as error:
                failures.append(f"{profile} {route} run {sample} failed: {error}")
                rows.append(f"| {route} | {profile} | {sample} | Failed |" + " |" * 10)
            print(rows[-1], flush=True)
    finally:
        server.terminate()
        server.wait()
    for route, profiles in scores.items():
        for profile, visits in profiles.items():
            error = budget_failure(visits)
            if error:
                failures.append(f"{profile} {route} {error}")
    rows.extend(["", *[f"- {message}" for message in failures]])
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
