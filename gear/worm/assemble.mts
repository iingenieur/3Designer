// Worm drive assembly preview. Usage (repo root): npx tsx gear/worm/assemble.mts
import { writeFileSync } from "node:fs";
import { loadPart, place } from "../../daiso/tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const base = loadPart(DIR + "worm-base.3d.json");
const worm = loadPart(DIR + "worm-worm.3d.json");
const wheel = loadPart(DIR + "worm-wheel.3d.json");
const pin = loadPart(DIR + "worm-pin.3d.json");
const B = base.parameters as Record<string, number>;
const wormY = B.wheelY - (B.d1 + B.m * B.z2) / 2;
// Worm and pin are modelled along Z; Ry(90°) lays them along +X. Wheel phase 2° meshes with the worm at 0° (interference sweep).
const features = [
  ...place(base, "base", "받침판", [0, 0, 0], [0, 0, 0]),
  ...place(worm, "worm", "웜", [0, 90, 0], [B.leftIn + 0.5, wormY, B.axisZ], ["", "-25*explode", ""]),
  ...place(pin, "pin", "축 핀", [0, 90, 0], [B.leftIn - B.upT - 2, wormY, B.axisZ], ["-30*explode", "", ""]),
  ...place(wheel, "wheel", "웜 휠", [0, 0, 2], [0, B.wheelY, B.axisZ - B.T / 2], ["", "", "25*explode"]),
];
writeFileSync(DIR + "worm-assembly.3d.json", JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features }, null, 1) + "\n");
console.log("assembly features", features.length, "→ worm-assembly.3d.json");
