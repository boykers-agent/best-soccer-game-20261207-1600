// A small seeded random number generator (mulberry32): the same seed gives the
// same bounce, the same crowd and the same match, which is what makes the
// screenshot scenes repeatable.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random point inside the stands, for one crowd member. */
export function crowdSpot(random) {
  const side = random() < 0.5 ? 0 : 1;
  const band = random() < 0.5 ? 0 : 1;
  const x = 30 + random() * 1220;
  const y = band === 0 ? 18 + random() * 52 : 650 + random() * 52;
  return { x, y, side, phase: random() * Math.PI * 2, hue: Math.floor(random() * 4) };
}
