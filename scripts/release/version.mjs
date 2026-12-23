// Android orders builds by one whole number, the version code; it must grow with every release.
// It is worked out from the version (package.json), so the two cannot drift apart:
// 1.0.0-beta.1 → 1000001, 1.0.0 → 1000099, 1.0.1-beta.1 → 1000101.

/** Two digits each for the minor version, the patch and the beta; 99 is the final release. */
export function versionCodeOf(version) {
  const parts = /^(\d+)\.(\d{1,2})\.(\d{1,2})(?:-beta\.([1-9]\d?))?$/.exec(version);
  if (!parts || parts[4] === '99') {
    throw new Error(`Version ${version} is not like 1.2.3 or 1.2.3-beta.4 (beta 1 to 98)`);
  }
  const [major, minor, patch, beta = 99] = parts.slice(1).map((part) => part && Number(part));
  return major * 1_000_000 + minor * 10_000 + patch * 100 + beta;
}
