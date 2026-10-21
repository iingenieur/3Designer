// Herringbone pair on the shared Geneva/intermittent base. Usage (repo root): npx tsx gear/herringbone/assemble.mts
import { writeFileSync } from "node:fs";
import { loadPart, place } from "../../daiso/tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const base = loadPart(DIR + "../intermittent/intermittent-base.3d.json");
const driver = loadPart(DIR + "herringbone-driver.3d.json");
const driven = loadPart(DIR + "herringbone-driven.3d.json");
const B = base.parameters as Record<string, number>;
const z = B.plateT + B.collarH;
// Driven phase 6.9° = centre of the free-play range found by the interference sweep.
const features = [
  ...place(base, "base", "공용 받침판", [0, 0, 0], [0, 0, 0]),
  ...place(driver, "driver", "구동 14T", [0, 0, 0], [-B.C / 2, 0, z], ["", "", "20*explode"]),
  ...place(driven, "driven", "피동 26T", [0, 0, 6.9], [B.C / 2, 0, z], ["", "", "20*explode"]),
];
writeFileSync(DIR + "herringbone-assembly.3d.json", JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features }, null, 1) + "\n");
console.log("assembly features", features.length, "→ herringbone-assembly.3d.json");
