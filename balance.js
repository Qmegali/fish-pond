// Edit this file to tune the published game. Percentages use 0.5 for 0.5%.
const releaseBalance = Object.freeze({
  // Golden fish, based on normal catches.
  catchThreshold: 20,
  chanceBase: 0.5,
  chanceStep: 0.01,
  chanceCap: 10,
  chanceOverride: null, // A fixed percentage bypasses the unlock.

  // Rainbow fish, based on golden catches.
  rainbowThreshold: 10,
  rainbowBase: 0.5,
  rainbowStep: 0.01,
  rainbowCap: 2.5,
  rainbowChanceOverride: null,

  // Cloud fish, based on rainbow catches.
  cloudThreshold: 10,
  cloudBase: 0.5,
  cloudStep: 0.025,
  cloudCap: 4,
  cloudChanceOverride: null,

  basketEnabled: true,
  basketRainbowThreshold: 5,
  basketCatchEffects: true,

  // Spawn intervals and reductions in milliseconds.
  firstJumpDelay: 2000,
  spawnInterval: 1000,
  spawnMaximum: 10000,
  minPerCatch: 5,
  minCatchCap: 500,
  minPerGold: 10,
  minGoldCap: 100,
  minPerRainbow: 10,
  minRainbowCap: 100,
  earlyMaxCatches: 20,
  earlyMaxPerCatch: 250,
  maxPerCatch: 10, // Per catch after the early reduction.
  maxCatchCap: 2000, // Cap on the later reduction alone.
  extraRollPercent: 2, // Per golden catch.
  maxRolls: 2,

  // Jump heights and starting depths are fractions of the pond height.
  gravity: 2.15, // Pond heights per second squared.
  highestOrigin: 0.68,
  lowestOrigin: 0.87,
  minPeak: 0.16,
  maxPeak: 0.45,
  rainbowTopHeightFraction: 0.2,
  cloudMinFlightSeconds: 1.9,
  cloudMaxFlightSeconds: 2.6
});
