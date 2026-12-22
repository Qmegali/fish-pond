// Fish Pond release settings. Percentages use 0.5 for 0.5%.
const releaseBalance = Object.freeze({
  "secretHatEffects": true,
  "piratesEnabled": false,
  "pirateThreshold": 10,
  "pirateBase": 0.1,
  "pirateStep": 0.002,
  "pirateCap": 2,
  "fishPrices": {
    "normal": 2,
    "golden": 10,
    "rainbow": 100,
    "cloud": 15,
    "flying": 20,
    "rain": 3,
    "lightning": 25,
    "pirate": 20
  },
  "partialSales": false,
  "saleMinimums": {
    "golden":    {"normal": 0},
    "rainbow":   {"normal": 50,  "golden": 0},
    "cloud":     {"normal": 50,  "golden": 0,   "rainbow": 0},
    "flying":    {"normal": 100, "golden": 10,  "rainbow": 0,  "cloud": 0},
    "rain":      {"normal": 200, "golden": 40,  "rainbow": 10, "cloud": 0,  "flying": 0},
    "lightning": {"normal": 400, "golden": 100, "rainbow": 20, "cloud": 10, "flying": 0},
    "pirate":    {"normal": 800, "golden": 200, "rainbow": 40, "cloud": 20, "flying": 10}
  },
  "swellsEnabled": true,
  "swellSpacingMin": 12,
  "swellSpacingMax": 25,
  "swellHoldMin": 1,
  "swellHoldMax": 5,
  "swellFade": 1,
  "swellSmall": 10,
  "swellLarge": 20,
  "blockStormRainbows": true,
  "postStormRainbow": true,
  "pauseGoldenThreshold": 5,
  "widthSpeedBrake": 15,
  "largestFishSpeedPercent": 125,
  "stormChanceBase": 0.2,
  "stormChanceCap": 0.8,
  "stormGrowthCatches": 200,
  "thunderChanceBase": 0,
  "thunderGrowthCatches": 500,
  "rainStartDelay": 2,
  "screenFlashPercent": 15,
  "boltFlashPercent": 60,
  "catchFlashPercent": 100,
  "catchThreshold": 40,
  "chanceBase": 2,
  "chanceStep": 0.01,
  "chanceCap": 20,
  "chanceOverride": null,
  "rainbowThreshold": 10,
  "rainbowBase": 0.5,
  "rainbowStep": 0.01,
  "rainbowCap": 2,
  "rainbowChanceOverride": null,
  "cloudThreshold": 8,
  "cloudBase": 0.5,
  "cloudStep": 0.02,
  "cloudCap": 6,
  "cloudChanceOverride": null,
  "flyingThreshold": 10,
  "flyingBase": 0.5,
  "flyingStep": 0.02,
  "flyingCap": 8,
  "flyingChanceOverride": null,
  "stormFlyingThreshold": 10,
  "stormDurationMin": 18,
  "stormDurationMax": 24,
  "thunderChance": 50,
  "rainIntervalMinPercent": 50,
  "rainIntervalMaxPercent": 100,
  "rainFlightMin": 0.8,
  "rainFlightMax": 0.86,
  "strikeSpacingMin": 2,
  "firstStrikeMin": 1.5,
  "firstStrikeMax": 2.5,
  "strikeSpacingMax": 6,
  "strikeDepthMin": 80,
  "strikeDepthMax": 93,
  "strikeDuration": 550,
  "strikeFade": 350,
  "basketEnabled": true,
  "basketElectrifyChance": 5,
  "basketRainThreshold": 5,
  "mouseCatchMargin": 3,
  "touchCatchMargin": 15,
  "showCatchHitboxes": false,
  "heightResponseAbove": 40,
  "heightResponseBelow": 70,
  "firstJumpDelay": 2000,
  "startingRollCredit": 0,
  "baseMinInterval": 800,
  "baseMaxInterval": 7000,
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
      },
      {
        "rate": 0,
        "count": 0,
        "cap": 0
      }
    ],
    "maxTotal": [
      {
        "rate": 100,
        "count": 10,
        "cap": 1000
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
  "swellLargeChance": 0,
  "swellChanceBonuses": [
    {
      "rate": 0.05,
      "count": 200,
      "cap": 10
    },
    {
      "rate": 0.5,
      "count": 20,
      "cap": 10
    },
    {
      "rate": 0.5,
      "count": 20,
      "cap": 10
    },
    {
      "rate": 0.5,
      "count": 10,
      "cap": 5
    },
    {
      "rate": 0.5,
      "count": 10,
      "cap": 5
    },
    {
      "rate": 0.5,
      "count": 10,
      "cap": 5
    },
    {
      "rate": 0.5,
      "count": 10,
      "cap": 5
    },
    {
      "rate": 0.5,
      "count": 10,
      "cap": 5
    },
    {
      "rate": 0.5,
      "count": 10,
      "cap": 5
    }
  ],
  "swellFrequencyBonuses": [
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
    },
    {
      "rate": 0,
      "count": 0,
      "cap": 0
    }
  ],
  "lullChance": 4,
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
      "count": 20,
      "cap": 80
    },
    {
      "rate": 2,
      "count": 10,
      "cap": 20
    },
    {
      "rate": 2,
      "count": 10,
      "cap": 20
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
  "gravity": 2.15,
  "highestOrigin": 0.68,
  "lowestOrigin": 0.87,
  "minPeak": 0.16,
  "maxPeak": 0.45,
  "rainbowTopHeightFraction": 0.2,
  "cloudMinFlightSeconds": 1.9,
  "cloudMaxFlightSeconds": 2.6,
  "swellExtreme": 80,
  "swellExtremeChance": 0,
  "swellExtremeChanceBonuses": [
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
    },
    {
      "rate": 0.1,
      "count": 20,
      "cap": 2
    }
  ],
  "swellHuge": 50,
  "swellHugeChanceBonuses": [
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
      "rate": 1,
      "count": 10,
      "cap": 10
    },
    {
      "rate": 0.5,
      "count": 5,
      "cap": 2.5
    },
    {
      "rate": 0.5,
      "count": 5,
      "cap": 2.5
    },
    {
      "rate": 0.5,
      "count": 5,
      "cap": 2.5
    },
    {
      "rate": 0.5,
      "count": 5,
      "cap": 2.5
    },
    {
      "rate": 0,
      "count": 0,
      "cap": 0
    }
  ]
});
