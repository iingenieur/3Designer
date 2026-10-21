// Intermittent gear assembly preview. Usage (repo root): npx tsx gear/intermittent/assemble.mts
import { writeFileSync } from "node:fs";
import { loadPart, place } from "../../daiso/tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const base = loadPart(DIR + "intermittent-base.3d.json");
const driver = loadPart(DIR + "intermittent-driver.3d.json");
const driven = loadPart(DIR + "intermittent-driven.3d.json");
const B = base.parameters, z = B.plateT + B.collarH;
// Driver at 0°: tooth 0 points at the driven gear. Driven turned half a pitch so a tooth gap faces it.
const features = [
  ...place(base, "base", "받침판", [0, 0, 0], [0, 0, 0]),
  ...place(driven, "driven", "피동 기어", [0, 0, 180 / driven.parameters.z], [B.C / 2, 0, z], ["", "", "15*explode"]),
  ...place(driver, "driver", "구동 기어", [0, 0, 0], [-B.C / 2, 0, z], ["", "", "30*explode"]),
];
writeFileSync(DIR + "intermittent-assembly.3d.json", JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features }, null, 1) + "\n");
console.log("assembly features", features.length, "→ intermittent-assembly.3d.json");
