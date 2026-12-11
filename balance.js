// Fish Pond release settings. Percentages use 0.5 for 0.5%.
const releaseBalance = Object.freeze({
  "blockStormRainbows": true,
  "postStormRainbow": true,
  "pauseGoldenThreshold": 5,
  "fishTravelSpeed": 1,
  "widthSpeedBrake": 15,
  "mouseSpeedPercent": 85,
  "largestFishSpeedPercent": 125,
  "stormChanceBase": 0.2,
  "stormChanceCap": 0.6,
  "stormGrowthCatches": 40,
  "thunderChanceBase": 0,
  "thunderGrowthCatches": 100,
  "rainStartDelay": 2,
  "screenFlashPercent": 15,
  "boltFlashPercent": 60,
  "catchFlashPercent": 100,
  "catchThreshold": 50,
  "chanceBase": 2,
  "chanceStep": 0.02,
  "chanceCap": 20,
  "chanceOverride": null,
  "rainbowThreshold": 10,
  "rainbowBase": 0.5,
  "rainbowStep": 0.03,
  "rainbowCap": 4,
  "rainbowChanceOverride": null,
  "cloudThreshold": 8,
  "cloudBase": 0.5,
  "cloudStep": 0.2,
  "cloudCap": 8,
  "cloudChanceOverride": null,
  "flyingThreshold": 10,
  "flyingBase": 0.5,
  "flyingStep": 0.2,
  "flyingCap": 8,
  "flyingChanceOverride": null,
  "stormFlyingThreshold": 10,
  "stormDurationMin": 18,
  "stormDurationMax": 24,
  "thunderChance": 50,
  "rainIntervalMinPercent": 40,
  "rainIntervalMaxPercent": 100,
  "rainFlightMin": 0.8,
  "rainFlightMax": 0.86,
  "strikeSpacingMin": 3,
  "firstStrikeMin": 1.5,
  "firstStrikeMax": 2.5,
  "strikeSpacingMax": 6,
  "strikeDepthMin": 80,
  "strikeDepthMax": 93,
  "strikeDuration": 620,
  "strikeTravel": 45,
  "strikeFade": 230,
  "basketEnabled": true,
  "basketRainThreshold": 5,
  "mouseCatchMargin": 3,
  "touchCatchMargin": 15,
  "showCatchHitboxes": false,
  "heightResponseAbove": 40,
  "heightResponseBelow": 70,
  "travelSpeedPercent": {
    "normal": 100,
    "rainbow": 95,
    "cloud": 100,
    "flying": 100,
    "rain": 100,
    "lightning": 100
  },
  "firstJumpDelay": 2000,
  "startingRollCredit": 0,
  "baseMinInterval": 800,
  "baseMaxInterval": 8000,
  "intervalStages": {
    "min": [
      {
        "rate": 10,
        "count": 10,
        "cap": 100
      },
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      },
      {
        "rate": 6,
        "count": 10,
        "cap": 60
      },
      {
        "rate": 5,
        "count": 10,
        "cap": 50
      },
      {
        "rate": 4,
        "count": 10,
        "cap": 40
      },
      {
        "rate": 3,
        "count": 10,
        "cap": 30
      },
      {
        "rate": 2,
        "count": 10,
        "cap": 20
      },
      {
        "rate": 1,
        "count": 10,
        "cap": 10
      }
    ],
    "max": [
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      },
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      },
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      },
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      },
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      },
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      },
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      },
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      }
    ],
    "maxTotal": [
      {
        "rate": 200,
        "count": 10,
        "cap": 2000
      },
      {
        "rate": 50,
        "count": 20,
        "cap": 1000
      },
      {
        "rate": 20,
        "count": 50,
        "cap": 1000
      }
    ]
  },
  "lullsEnabled": true,
  "lullSpacingMin": 14,
  "lullSpacingMax": 28,
  "lullFadeOut": 1,
  "lullHoldMin": 1,
  "lullHoldMax": 5,
  "lullFadeIn": 1,
  "catchBonuses": [
    {
      "rate": 4,
      "count": 25,
      "cap": 100
    },
    {
      "rate": 4,
      "count": 25,
      "cap": 100
    },
    {
      "rate": 4,
      "count": 25,
      "cap": 100
    },
    {
      "rate": 2,
      "count": 25,
      "cap": 50
    },
    {
      "rate": 2,
      "count": 25,
      "cap": 50
    },
    {
      "rate": 0,
      "count": 0,
      "cap": 0
    },
    {
      "rate": 0,
      "count": 0,
      "cap": 0
    }
  ],
  "gravity": 2.15,
  "highestOrigin": 0.68,
  "lowestOrigin": 0.87,
  "minPeak": 0.16,
  "maxPeak": 0.45,
  "rainbowTopHeightFraction": 0.2,
  "cloudMinFlightSeconds": 1.9,
  "cloudMaxFlightSeconds": 2.6
});
