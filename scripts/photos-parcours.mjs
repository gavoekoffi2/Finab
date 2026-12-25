// Prépare les photos de la spirale (« Le chemin de la réussite ») : node scripts/photos-parcours.mjs
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const source = await readFile("src/components/home/ParcoursSection.tsx", "utf8");
for (const [, file] of source.matchAll(/src: "\/images\/([^"]+)"/g)) {
  const name = path.parse(file).name;
  for (const width of [750, 1200]) {
    const { size } = await sharp(`public/images/${file}`).resize({ width, withoutEnlargement: true }).webp({ quality: 74 }).toFile(`public/images/parcours/${name}-${width}.webp`);
    console.log(name, width, Math.round(size / 1024), "Ko");
  }
}
