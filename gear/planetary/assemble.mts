// Planetary gear set: ring housing (also the base), sun, 3 planets, carrier. Usage (repo root): npx tsx gear/planetary/assemble.mts
import { writeFileSync } from "node:fs";
import { loadPart, place } from "../../daiso/tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const ring = loadPart(DIR + "planetary-ring.3d.json");
const sun = loadPart(DIR + "planetary-sun.3d.json");
const planet = loadPart(DIR + "planetary-planet.3d.json");
const carrier = loadPart(DIR + "planetary-carrier.3d.json");
const R = ring.parameters as Record<string, number>;
const C = (R.m * (R.zs + 12)) / 2;
// Planets turned half a pitch (15°) so a gap faces both the sun and the ring tooth (interference sweep: 0 mm³).
const features = [
  ...place(ring, "ring", "링 하우징", [0, 0, 0], [0, 0, 0]),
  ...place(sun, "sun", "태양 기어", [0, 0, 0], [0, 0, R.floorT + R.collarH], ["", "", "45*explode"]),
  ...[0, 120, 240].flatMap((a, k) =>
    place(planet, `planet${k}`, `유성 기어 ${k + 1}`, [0, 0, 15], [C * Math.cos((a * Math.PI) / 180), C * Math.sin((a * Math.PI) / 180), R.floorT], ["", "", "25*explode"]),
  ),
  // Carrier is printed plate-down; flipped so the pins hang into the planets.
  ...place(carrier, "carrier", "캐리어", [180, 0, 0], [0, 0, R.floorT + 6.5 + 3], ["", "", "35*explode"]),
];
writeFileSync(DIR + "planetary-assembly.3d.json", JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features }, null, 1) + "\n");
console.log("assembly features", features.length, "→ planetary-assembly.3d.json");
