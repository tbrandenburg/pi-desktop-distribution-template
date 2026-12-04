import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const upstream = resolve(process.argv[2] ?? "upstream");
const config = JSON.parse(readFileSync(join(root, "distribution.json"), "utf8"));
if (typeof config.productName !== "string" || !config.productName.trim() ||
    !/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(config.appId) ||
    !/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(config.profileId)) throw Error("Invalid distribution identity");
const profile = join(root, "profile");
for (const name of readdirSync(profile)) {
  if (!["models.json", "settings.json", "extensions"].includes(name)) throw Error("Unexpected profile resource: " + name);
}
for (const name of ["models.json", "settings.json"]) JSON.parse(readFileSync(join(profile, name), "utf8"));
const staging = join(upstream, "distribution-profile");
if (existsSync(staging)) throw Error("Use a fresh upstream checkout");
mkdirSync(staging);
cpSync(profile, staging, { recursive: true });
writeFileSync(join(staging, "identity.json"), JSON.stringify(config));
const entry = join(upstream, "src/main/index.mts");
const source = readFileSync(entry, "utf8");
if (!source.includes("const agentDir = getAgentDir();") || source.includes("distribution-bootstrap")) throw Error("Upstream startup changed; review overlay");
cpSync(join(root, "scripts/distribution-bootstrap.mts"), join(upstream, "src/main/distribution-bootstrap.mts"));
writeFileSync(entry, 'import "./distribution-bootstrap.mjs";\n' + source);
const builder = join(upstream, "electron-builder.yml");
let yaml = readFileSync(builder, "utf8");
function replaceOnce(from, to) {
  if (yaml.split(from).length !== 2) throw Error("Upstream builder config changed: " + from);
  yaml = yaml.replace(from, to);
}
replaceOnce("appId: dev.pi.desktop", "appId: " + JSON.stringify(config.appId));
replaceOnce("productName: Pi Desktop", "productName: " + JSON.stringify(config.productName));
replaceOnce("extraResources:\n", "extraResources:\n  - from: distribution-profile\n    to: distribution-profile\n");
replaceOnce("win:\n", "win:\n  executableName: pi-desktop-distribution\n");
writeFileSync(builder, yaml);
const icon = join(root, "branding/icon.png");
if (existsSync(icon)) cpSync(icon, join(upstream, "assets/icon.png"));
cpSync(join(root, "scripts/smoke.mjs"), join(upstream, "scripts/distribution-smoke.mjs"));
console.log("Prepared distribution: " + config.productName);
