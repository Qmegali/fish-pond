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

  basketEnabled: false,
  basketRainbowThreshold: 5,
  basketCatchEffects: true,

  // Spawn intervals and reductions in milliseconds.
  firstJumpDelay: 2000,
  spawnInterval: 800,
  spawnMaximum: 8000,
  minPerNormal: 5,
  minNormalCap: 50,
  minPerGold: 5,
  minGoldCap: 50,
  minPerRainbow: 5,
  minRainbowCap: 50,
  minPerCloud: 5,
  minCloudCap: 50,
  earlyMaxCatches: 10,
  earlyMaxPerCatch: 200,
  middleMaxCatches: 20,
  middleMaxPerCatch: 50,
  lateMaxCatches: 50,
  lateMaxPerCatch: 20,
  startingExtraRollPercent: 0,
  extraRollPercent: 4, // Percentage points per eligible catch.
  rollCatchesPerType: 25,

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
