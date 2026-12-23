// The site config stages assets before yuweb imports routes. Use the same
// filenames for page entries, stylesheet links and their nested imports.
const versions = new Map<string, string>();

export function versionAssets(names: ReadonlyArray<string>, revision: string) {
  for (const name of names) {
    versions.set(name, name + "-" + revision);
  }
}

export function assetName(name: string) {
  return versions.get(name) ?? name;
}
