// Geneva drive assembly preview: base plate + wheel + drive at rest (pin pointing away from the wheel).
// Usage (repo root): npx tsx gear/geneva/assemble.mts
import { writeFileSync } from "node:fs";
import { loadPart, place } from "../../daiso/tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const base = loadPart(DIR + "geneva-base.3d.json");
const wheel = loadPart(DIR + "geneva-wheel.3d.json");
const drive = loadPart(DIR + "geneva-drive.3d.json");
const B = base.parameters;
const z = B.plateT + B.collarH;

// Wheel before drive: the wheel's lock-arc cuts reach the drive's centre and would cut the drive if placed after it.
// Drive at 135° (rest): its wheel-clearance cut faces away from the wheel and the arm stays on the plate.
const features = [
  ...place(base, "base", "받침판", [0, 0, 0], [0, 0, 0]),
  ...place(wheel, "wheel", "휠", [0, 0, 0], [B.C / 2, 0, z], ["", "", "15*explode"]),
  ...place(drive, "drive", "구동 크랭크", [0, 0, 135], [-B.C / 2, 0, z], ["", "", "30*explode"]),
];

writeFileSync(DIR + "geneva-assembly.3d.json",
  JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features }, null, 1) + "\n");
console.log("assembly features", features.length, "→ geneva-assembly.3d.json");
