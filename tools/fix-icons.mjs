import fs from "node:fs";
const f = "server/lib/icons.json", m = "server/lib/icons-meta.json";
const icons = JSON.parse(fs.readFileSync(f, "utf8"));
const meta = JSON.parse(fs.readFileSync(m, "utf8"));
const fix = {
  "microsoft/vscode": { src: "iconify:devicon", path: "https://api.iconify.design/devicon/vscode.svg" },
  "penpot/penpot": { src: "simpleicons", path: "https://cdn.simpleicons.org/penpot" }
};
for (const [k, v] of Object.entries(fix)) { icons[k] = v.path; meta[k] = { src: v.src, path: v.path }; }
fs.writeFileSync(f, JSON.stringify(icons, null, 1));
fs.writeFileSync(m, JSON.stringify(meta, null, 1));
console.log("fixed", Object.keys(fix).length);
const total = Object.keys(icons).length;
const empty = Object.values(icons).filter(v => !v).length;
console.log("total", total, "empty", empty);
