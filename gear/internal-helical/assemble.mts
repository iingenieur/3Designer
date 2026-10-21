// Helical ring gear assembly preview: ring hangs upside down on the centre pillar, pinion on its own post.
// Usage (repo root): npx tsx gear/internal-helical/assemble.mts
import { writeFileSync } from "node:fs";
import { loadPart, place } from "../../daiso/tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const base = loadPart(DIR + "internal-helical-base.3d.json");
const ring = loadPart(DIR + "internal-helical-ring.3d.json");
const pinion = loadPart(DIR + "internal-helical-pinion.3d.json");
const B = base.parameters, R = ring.parameters;
const pinZ = B.plateT + B.collarH;
const roofZ = pinZ + B.H + B.gap; // ring roof underside rests on the pillar top
// Twist starts at the ring's roof and the pinion's bottom; both helices turn at rates with rateP·zp = rateR·zr,
// so turning the ring by rateR·(roofZ − pinZ) lines its tooth gaps up with the pinion at every height.
const rateR = (360 * Math.tan((R.beta * Math.PI) / 180)) / (Math.PI * R.m * R.zr);
// Ring first: its tooth cut clears the whole inside and would also cut the pillar and pinion if they came before it.
const features = [
  ...place(ring, "ring", "링 기어", [180, 0, rateR * (roofZ - pinZ)], [0, 0, roofZ + R.roofT], ["", "", "30*explode"]),
  ...place(base, "base", "받침판", [0, 0, 0], [0, 0, 0]),
  ...place(pinion, "pinion", "피니언", [0, 0, 0], [(B.m * (B.zr - B.zp)) / 2, 0, pinZ], ["", "", "15*explode"]),
];
writeFileSync(DIR + "internal-helical-assembly.3d.json", JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features }, null, 1) + "\n");
console.log("assembly features", features.length, "→ internal-helical-assembly.3d.json");
