// Rack and pinion assembly preview. Usage (repo root): npx tsx gear/rack-pinion/assemble.mts
import { writeFileSync } from "node:fs";
import { loadPart, place } from "../../daiso/tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const base = loadPart(DIR + "rack-pinion-base.3d.json");
const rack = loadPart(DIR + "rack-pinion-rack.3d.json");
const pinion = loadPart(DIR + "rack-pinion-pinion.3d.json");
const B = base.parameters;
// Pinion turned −90° so its first tooth points down into the rack's centre gap (even tooth count).
const features = [
  ...place(base, "base", "받침판", [0, 0, 0], [0, 0, 0]),
  ...place(rack, "rack", "랙", [0, 0, 0], [0, B.pitchY, B.plateT], ["", "", "15*explode"]),
  ...place(pinion, "pinion", "피니언", [0, 0, -90], [0, B.pitchY + (B.m * B.zp) / 2, B.plateT + B.collarH], ["", "", "30*explode"]),
];
writeFileSync(DIR + "rack-pinion-assembly.3d.json", JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features }, null, 1) + "\n");
console.log("assembly features", features.length, "→ rack-pinion-assembly.3d.json");
