// North-up chart of the same heightfield the rider flies over. Bake it once, then crop
// the canvas as the rider moves. Pixel (0, 0) is the world's north-west corner.
const SIZE = 640;
export const MAP_OCEAN = '#294e5d';

export function createMapTerrain(terrain, town) {
  const { world, sea } = terrain.meta;
  const cell = world / SIZE;
  const heights = new Float32Array(SIZE * SIZE);
  for (let row = 0; row < SIZE; row++) {
    const z = (row + 0.5) * cell - world / 2;
    for (let col = 0; col < SIZE; col++) {
      const x = (col + 0.5) * cell - world / 2;
      heights[row * SIZE + col] = terrain.heightAt(x, z) - sea;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d', { alpha: false });
  const image = context.createImageData(SIZE, SIZE);
  const pixels = image.data;
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const index = row * SIZE + col;
      const h = heights[index];
      const west = col > 0 ? heights[index - 1] : h;
      const north = row > 0 ? heights[index - SIZE] : h;
      const east = col + 1 < SIZE ? heights[index + 1] : h;
      const south = row + 1 < SIZE ? heights[index + SIZE] : h;
      const i = index * 4;
      if (h < 0) {
        const shoal = Math.max(0, 1 + h / 38);
        // Deep water matches MAP_OCEAN, including past the heightfield bounds.
        pixels[i] = 41 + 39 * shoal;
        pixels[i + 1] = 78 + 44 * shoal;
        pixels[i + 2] = 93 + 38 * shoal;
      } else if (Math.min(west, north, east, south) < 0) {
        pixels[i] = 205;
        pixels[i + 1] = 202;
        pixels[i + 2] = 158;
      } else {
        const upland = Math.min(h / 380, 1);
        const slope = (east + south - west - north) / (2 * cell);
        const relief = Math.max(-24, Math.min(24, slope * 28));
        // A thin line at each 50 m rise, sampled against the adjacent texels.
        const band = Math.floor(h / 50);
        const contour = band !== Math.floor(west / 50) || band !== Math.floor(north / 50);
        const shade = relief - (contour ? 14 : 0);
        pixels[i] = 121 + 52 * upland + shade;
        pixels[i + 1] = 148 + 21 * upland + shade;
        pixels[i + 2] = 114 + 23 * upland + shade;
      }
      pixels[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  // The river sits above sea level and its upper reaches are narrower than one texel.
  // Draw its baked centreline in world metres up to the fjord.
  context.setTransform(1 / cell, 0, 0, 1 / cell, SIZE / 2, SIZE / 2);
  const river = terrain.meta.river;
  if (river?.length) {
    context.beginPath();
    context.moveTo(river[0][0], river[0][1]);
    for (const [x, z] of river) {
      context.lineTo(x, z);
      if (terrain.heightAt(x, z) <= sea) break;
    }
    context.lineWidth = cell * 1.5;
    context.lineJoin = 'round';
    context.strokeStyle = '#487e89';
    context.stroke();
  }

  // Small dots denote real building centres, so the harbour, villages and scattered
  // farms have distinct, stable footprints at the local map scale.
  context.fillStyle = '#705e50';
  for (const building of town?.buildings ?? []) {
    const [x, , z] = building.pos;
    context.fillRect(x - 4, z - 4, 8, 8);
  }
  return canvas;
}
