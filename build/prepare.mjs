import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const upstream = resolve(process.argv[2] ?? "upstream");
const config = JSON.parse(readFileSync(join(root, "distribution.json"), "utf8"));
if (typeof config.productName !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9 ._-]*$/.test(config.productName) ||
    !/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(config.appId) ||
    !/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(config.profileId)) throw Error("Invalid distribution identity");

const staging = join(upstream, "distribution-profile");
if (existsSync(staging)) throw Error("Use a fresh upstream checkout");
mkdirSync(staging);
for (const name of ["models.json", "settings.json"]) {
  JSON.parse(readFileSync(join(root, name), "utf8"));
  cpSync(join(root, name), join(staging, name));
}
if (existsSync(join(root, "extensions"))) cpSync(join(root, "extensions"), join(staging, "extensions"), { recursive: true });
writeFileSync(join(staging, "identity.json"), JSON.stringify(config));

const entry = join(upstream, "src/main/index.mts");
const source = readFileSync(entry, "utf8");
if (!source.includes("const agentDir = getAgentDir();") || source.includes("distribution-bootstrap")) throw Error("Upstream startup changed; review overlay");
cpSync(join(root, "build/bootstrap.mts"), join(upstream, "src/main/distribution-bootstrap.mts"));
writeFileSync(entry, 'import "./distribution-bootstrap.mjs";\n' + source);

const builder = join(upstream, "electron-builder.yml");
// Git on Windows can check out CRLF even when upstream stores LF.
let yaml = readFileSync(builder, "utf8").replace(/\r\n/g, "\n");
function replaceOnce(from, to) {
  if (yaml.split(from).length !== 2) throw Error("Upstream builder config changed: " + from);
  yaml = yaml.replace(from, to);
}
replaceOnce("appId: dev.pi.desktop", "appId: " + JSON.stringify(config.appId));
replaceOnce("productName: Pi Desktop", "productName: " + JSON.stringify(config.productName));
replaceOnce("\nextraResources:\n", "\nextraResources:\n  - from: distribution-profile\n    to: distribution-profile\n");
for (const platform of ["linux", "win"]) {
  replaceOnce("\n" + platform + ":\n", "\n" + platform + ":\n  executableName: " + config.profileId + "\n");
}
writeFileSync(builder, yaml);
const pkg = join(upstream, "package.json");
const manifest = JSON.parse(readFileSync(pkg, "utf8"));
manifest.desktopName = config.appId;
writeFileSync(pkg, JSON.stringify(manifest, null, 2) + "\n");
for (const icon of ["icon.png", "icon.icns"]) {
  if (existsSync(join(root, "branding", icon))) cpSync(join(root, "branding", icon), join(upstream, "assets", icon));
}
cpSync(join(root, "build/smoke.mjs"), join(upstream, "scripts/distribution-smoke.mjs"));
console.log("Prepared distribution: " + config.productName);
