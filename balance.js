// Edit this file to tune the published game. Percentages use 0.5 for 0.5%.
function intervalStage(rate,count) {
  return {rate,count,cap:rate*count};
}
const releaseBalance = Object.freeze({
  // Golden fish, based on normal catches.
  catchThreshold: 50,
  chanceBase: 2,
  chanceStep: 0.01,
  chanceCap: 15,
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
  cloudStep: 0.05,
  cloudCap: 4,
  cloudChanceOverride: null,

  basketEnabled: true,
  basketRainbowThreshold: 5,
  basketCatchEffects: true,

  // Extra distance from the fish outline in CSS pixels, by pointer type.
  mouseCatchMargin: 3,
  touchCatchMargin: 10,
  showCatchHitboxes: false,

  firstJumpDelay: 2000,
  startingRollCredit: 0, // 100 percentage points guarantee one extra roll.
  baseMinInterval: 800,
  baseMaxInterval: 8000,
  // Rows are normal stage 1, normal stage 2, golden, rainbow and cloud.
  // Rate and cap are milliseconds. Count includes any partial final catch.
  intervalStages: {
    min: [
      intervalStage(5,10), intervalStage(0,0),
      intervalStage(5,10), intervalStage(5,10), intervalStage(5,10)
    ],
    max: [
      intervalStage(0,0), intervalStage(0,0),
      intervalStage(0,0), intervalStage(0,0), intervalStage(0,0)
    ],
    // Consecutive maximum-interval reductions earned by catches of any type.
    maxTotal: [
      intervalStage(200,10), intervalStage(50,20), intervalStage(20,50)
    ]
  },
  lullsEnabled: true,
  lullSpacingMin: 20, // Seconds from one lull start to the next.
  lullSpacingMax: 50,
  lullFadeOut: 1,
  lullHoldMin: 1,
  lullHoldMax: 4,
  lullFadeIn: 1,
  // Normal, golden, rainbow, cloud. Rate and cap are percentage points.
  catchBonuses: [
    intervalStage(4,25), intervalStage(4,25),
    intervalStage(4,25), intervalStage(4,25)
  ],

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
