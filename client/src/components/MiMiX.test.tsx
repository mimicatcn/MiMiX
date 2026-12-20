import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { defaultSiteBranding } from "../lib/siteBranding";

const read = (path: string) => readFileSync(path, "utf8");

test("MiMiX entry and source card agree on the public identity", () => {
  assert.equal(defaultSiteBranding.siteTitle, "MiMiX");
  assert.match(read("index.html"), /<title>MiMiX<\/title>/);
  const settings = read("client/src/pages/Settings.tsx");
  const info = settings.slice(settings.lastIndexOf("<GoogleLoginSettingsCard />"));
  assert.match(info, /MiMiX 源码与许可/);
  assert.deepEqual(info.match(/href=[^\s]+/g), ["href={mimixSourceUrl}"]);
  assert.doesNotMatch(info, /https?:\/\//);
  assert.doesNotMatch(settings, /AuthorSupportDialog|androidApkDownloadUrl|iosIpaDownloadUrl|checkUpdate|t\.me\//);
  assert.match(read("client/src/lib/mimix.ts"), /github\.com\/mimicatcn\/MiMiX/);
  assert.match(read("client/src/components/DashboardLayout.tsx"), /href=\{mimixSourceUrl\}/);
  assert.doesNotMatch(read("client/src/components/PublicEntryRoute.tsx"), /ForwardXLogo/);
  assert.doesNotMatch(read("client/src/components/LoginLayout.tsx"), /<header|<aside|<footer/);
  assert.match(read("client/src/pages/Login.tsx"), /setPasswordRecoveryOpen\(true\)/);
});
