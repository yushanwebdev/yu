#!/bin/sh
set -eu

vendor=$(cd "$(dirname "$0")/../static/vendor" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
npm install --prefix . --ignore-scripts --no-save --no-package-lock \
  @ui-sdk/web@0.1.0-beta.25 @ui-sdk/core@0.1.0-beta.25 esbuild@0.25.12

bundle() {
  printf '%s\n' "$3" | ./node_modules/.bin/esbuild --bundle --minify --global-name="$1" --outfile="$2"
}

# Register toggle and dialog together so they share one runtime on detail pages.
bundle YuSDK sdk.min.js 'import "@ui-sdk/web/toggle"'
bundle YuSDK dialog-sdk.min.js 'import "@ui-sdk/web/toggle"; import "@ui-sdk/web/dialog"'
bundle YuControls controls.min.js 'export { bindDrag } from "@ui-sdk/core"'

cp sdk.min.js dialog-sdk.min.js controls.min.js "$vendor/"
