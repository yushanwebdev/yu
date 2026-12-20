"""Measure the built site with Lighthouse's mobile and desktop profiles."""
import json
import os
from pathlib import Path
import subprocess

CLI = Path(__file__).parent / "node_modules/lighthouse/cli/index.js"
REPORTS = Path("test-results/lighthouse")
ROUTES = ("/", "/finding-font/", "/tedx-colombo-2025/")
METRICS = ("first-contentful-paint", "largest-contentful-paint", "total-blocking-time",
           "cumulative-layout-shift", "speed-index")


def measure(origin, route, profile):
    name = f"{route.strip('/') or 'home'}-{profile}"
    output = REPORTS / name
    command = [
        "node", str(CLI), origin + route, "--quiet", "--only-categories=performance",
        "--chrome-flags=--headless=new --disable-dev-shm-usage",
        "--output=html", "--output=json", f"--output-path={output}",
    ]
    if profile == "desktop":
        command.append("--preset=desktop")
    subprocess.run(command, check=True, timeout=180)
    report = json.loads(output.with_suffix(".report.json").read_text())
    score = report["categories"]["performance"]["score"]
    if report.get("runtimeError") or score is None or report["finalDisplayedUrl"] != origin + route:
        raise ValueError(f"Invalid result for {name}: {report.get('runtimeError') or 'check score and URL'}")
    values = [report["audits"][metric]["numericValue"] for metric in METRICS]
    fcp, lcp, tbt, cls, speed = values
    points = round(score * 100)
    warnings = report.get("runWarnings", [])
    for message in warnings:
        print(name, message)
    if points < 100:
        print(f"::warning::{name} scored {points}/100. See the Lighthouse reports for recommendations.")
    row = (f"| {route} | {profile} | {points} | {fcp:.0f} | {lcp:.0f} | {tbt:.0f} | "
           f"{cls:.3f} | {speed:.0f} | {len(warnings)} |")
    return row, {"score": points, "warnings": len(warnings)}


def main():
    REPORTS.mkdir(parents=True, exist_ok=True)
    rows = [
        "### Lighthouse performance",
        "Target 100. One local lab run per profile. Timings in milliseconds.",
        "",
        "| Route | Profile | Score | FCP | LCP | TBT | CLS | Speed index | Warnings |",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|",
    ]
    scores = {route: {} for route in ROUTES}
    failures = []
    server = subprocess.Popen(["node", "vendor/yuweb/src/cli.ts", "serve", "--port", "0"],
                              stdout=subprocess.PIPE, text=True)
    try:
        origin = server.stdout.readline().split()[-1].rstrip("/")
        for profile in ("mobile", "desktop"):
            for route in ROUTES:
                try:
                    result, scores[route][profile] = measure(origin, route, profile)
                    rows.append(result)
                    print(result, flush=True)
                except (OSError, subprocess.SubprocessError, ValueError, KeyError) as error:
                    failures.append(f"{profile} {route} failed: {error}")
                    rows.append(f"| {route} | {profile} | Failed | | | | | | |")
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
