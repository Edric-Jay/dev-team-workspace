import { describe, expect, it } from "vitest";
import { formatFileSize, isNewerVersion, latestAppRelease, parseVersion, type GitHubRelease } from "../lib/domain/release";

const release = (tag: string, assets: string[], extra: Partial<GitHubRelease> = {}): GitHubRelease => ({
  tag_name: tag,
  html_url: `https://example.test/releases/${tag}`,
  draft: false,
  prerelease: false,
  published_at: "2026-12-14T00:00:00Z",
  assets: assets.map((name) => ({ name, browser_download_url: `https://example.test/${tag}/${name}`, size: 10_254_565 })),
  ...extra,
});

describe("app releases", () => {
  it("compares versions by number, not text", () => {
    expect(parseVersion("v1.2.3")).toEqual([1, 2, 3]);
    expect(parseVersion("0.1.0-capture")).toEqual([0, 1, 0]);
    expect(parseVersion("latest")).toBeNull();
    expect(isNewerVersion("0.1.10", "0.1.9")).toBe(true);
    expect(isNewerVersion("0.2.0", "0.10.0")).toBe(false);
    expect(isNewerVersion("0.1.0", "0.1.0")).toBe(false);
    expect(isNewerVersion("junk", "0.1.0")).toBe(false);
  });

  it("picks the newest published Kinsenas release that has an APK", () => {
    const latest = latestAppRelease([
      release("other-project-v9.0.0", ["kinsenas.apk"]),
      release("kinsenas-v0.3.0", ["kinsenas.apk"], { draft: true }),
      release("kinsenas-v0.2.1", ["kinsenas.apk"], { prerelease: true }),
      release("kinsenas-v0.2.0", ["notes.txt"]),
      release("kinsenas-v0.1.1", ["kinsenas.apk", "kinsenas-capture.apk"]),
      release("kinsenas-v0.1.2", ["kinsenas.apk"]),
    ]);
    expect(latest).toMatchObject({ version: "0.1.2", apk: { url: "https://example.test/kinsenas-v0.1.2/kinsenas.apk" }, captureApk: null });
    expect(latestAppRelease([release("other-v1.0.0", ["kinsenas.apk"])])).toBeNull();
    expect(formatFileSize(10_254_565)).toBe("10.3 MB");
  });
});
