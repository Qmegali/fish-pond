# Fish Pond changes

## December 22, 2026

- Added Stats to the menu
- Added a new hat
- Adjusted Fisher’s hat
- Adjusted gallery unlocks and menu notifications
- Adjusted fish spawn behavior
- Prevented accidental zooming during multi-finger catches

## December 15, 2026

- Added a new hat
- Adjusted lightning arrangements
- Adjusted fish spawn intervals and fish and hat prices
- Fixed menu notifications
- Improved save protection

## December 14, 2026

- Added menu, selling fish, hats, and fish gallery
- Adjusted when hats become available
- Selling fish now sells all fish, as intended
- Adjusted basket movement range, desktop pickup behavior, and mobile resting position
- Adjusted fish spawn behavior, movement, and rarity
- Cleaned up fish sprites and visual effects
- Improved support for different screen sizes

## December 10, 2026

- The golden counter uses its base color, and the rainbow counter uses 120% saturation. These colors are fixed in the release stylesheet.
- Fish sprites move in whole CSS pixels. The default catch margin is 15 px for touch and 3 px for mouse and pen.

- Applied the latest exported balance settings. The basket unlocks at five rain catches. Golden and rainbow catch particles travel farther for hand catches and basket fountains.

- Fish travel at their original speed by default. Travel speeds has its own debug section above Effect previews. It includes the 63% toggle, per-fish sliders, and pond scaling referenced to 393 × 641. Defaults are 40% height response above 641 px and 70% below, 15% width slowdown, 85% mouse speed and a linear size multiplier reaching 125% at 64 px. Settings apply live and export with the balance. Lightning has independent bolt timing. The gallery plays each effect in one isolated pond using the same code as gameplay. Golden flight emits a sparkle every 90 ms. All effects use one presentation across system motion preferences.
- Pause unlocks at five golden catches and slides in over two seconds. The threshold is adjustable under Unlocks. Basket catches always use their basket effects. Rain fish and splashes have lighter weather-matched palettes, and the light above flying fish is stronger.
- Storms last 18–24 seconds. Their chance per clear second rises from 0.2% at 10 flying catches to 0.6% at 50. The thunderstorm share rises from 0% at zero rain catches to 50% at 100. Rain fish start after a configurable two-second delay and land in the deeper half of their former range. Rain and lightning have separate interval and extra-roll controls, initially zero. Rounded cloud bands recede toward the hills with independently varied scallops, spacing and undulation. The nearest bank passes in front of fish, bolts, and the flying-fish glow. Debug can tune the unlock, weather timing, rain intervals and flight times, thunder odds, bolt depth and timing, and the brightness of the screen flash, bolt flash and lightning catch. The release export includes these settings.
- Rain fish have lighter shadows and blend smoothly between clear, rain and thunder colors. Cloud fish use the original white sprite with faint shading just inside its edges. Rain and thunder tint the same artwork smoothly as the weather fades. The cloud silhouette and its catch area follow both lower fins of the normal fish. The mouth has a soft, localized outline. Rain fish sweep down at a shallower angle and nearly the same speed every 40–100% of the minimum interval. Hand catches scatter slim, continuous pixel streams in all directions. Water streams and fuller, longer-lived cloud puffs start across the caught fish. Basket bursts start within a fish width of the catch, with feathers emerging from half that span. Rain streams launch away from the fish center. Half of each basket burst of rain, gold, rainbow, cloud or feathers passes in front of the basket. Twelve evenly spaced cloud clumps spread in a softer, tighter burst, then lift and fade together. They fill a disk for hand catches and an upward fan at the basket. Their horizontal travel follows their distance from the impact center. Splash launch speed and gravity follow the selected fish flight speed, and the streams ripple the pond on impact.
- Lightning fish form a branching white-hot channel reaching 80–93% of the screen height in 45 ms. The subdued white flash fades to reveal the fish above an exposed, pointed tip. A catchable fish sits at the base of the point. The middle zigzag sits six percentage points lower along the strike. Angular forks branch into separate bands of open space. A single softened flash lights the whole pond. The lightning counter has a steady golden glow. The strike flash and catch crackles match in both motion modes. Each catch removes one fish. Its glow expands in 65 ms, and a second pulse lights the branching crackles. The other fish stay catchable through the 620 ms strike and 230 ms fade.
- Flying fish tilt throughout their ascent beneath a slowly fading trapezoid of light with 45-degree sides. A tap sends fourteen softly shaded white pixel feathers spiraling outward alongside the eight-line pop. From the basket, the feathers rise in a fan and flutter back down. Press P or use the upper-left button to pause and resume. Tap or click the main counter ten times in a row to open debug, including before pause unlocks. Two backticks also open debug.
- Golden flight sparkles alternate behind the tail, with larger pixel glints that linger for 520–760 ms. They twinkle in both modes. Both modes use the reduced-motion rainbow catch and the 1.6-second rainbow trail, which starts fading after 0.32 seconds. Golden catches use the reduced-motion burst in both modes, with eighteen flakes ranging from short central glints to longer outward streaks. Flying feathers use their reduced-motion travel in both modes.
- Applied the exported balance settings. Flying fish unlock at ten cloud catches and rise on a single visible feathered wing. Swiping the pond on mobile keeps the game in place.
- Debug groups golden, rainbow, cloud and flying fish in a single catch chance table. The confetti celebration winds down within seven seconds.
- At 100, 1,000 and 10,000 total catches, vivid two-tone pixel confetti tumbles around the counter. Pieces spin as they fan outward and fall in both motion modes. They fade at different heights above the hills and over the water.
- The debug menu can download the current tuning as a replacement `balance.js` for release.

## December 8, 2026

- The roll interval visualizer shows the theoretical interval distribution and its middle 80% for the live lull phase, full bonus, or full lull.

- Finger taps have a 10 px catch margin. Mouse and pen presses have a 3 px margin. Both are adjustable in debug.
- Debug can show both catch areas on airborne fish. The hand cursor follows the full mouse or pen catch area.

- The pond uses the release’s shortest-roll model. Each type contributes four percentage points per catch up to 25 catches by default. Debug calculates any one of bonus per catch, total cap, and eligible catches from the other two.
- Spawn intervals use the main release balance. The minimum starts at 800 ms and drops 5 ms for each of the first ten catches per type. The maximum starts at 8,000 ms and drops 200 ms for the first ten total catches, 50 ms for the next twenty and 20 ms for the next fifty. The debug editor exposes all three total-catch stages alongside the per-type adjustments.
- Lulls start 20–50 seconds apart. Extra roll credit fades out over one second, stays at zero for 1–4 seconds, and returns over one second. Debug can adjust the timings, preview a lull or disable lulls.
- The optional corner readout mirrors the debug statistics during play, including phase, timer, active rolls and target rate, interval bounds and measured average.
- Golden fish unlock at 50 normal catches with a 2% chance and cap at 15%. Cloud chance grows by 0.05 percentage points per additional rainbow catch. The basket unlocks at five rainbow catches and must be held to catch fish.
- The 100th total catch blows 200 pieces of rainbow confetti in over two seconds. The pieces tumble in shared gusts, flutter individually, and fade about halfway down the screen. Reduced motion keeps the full count with a gentler descent.

## December 6, 2026

- The maximum spawn interval starts at 8 seconds. It drops by 200 ms per catch for the first 10 catches, 50 ms for the next 20, and 20 ms for the next 50, settling at 4 seconds.
- The minimum spawn interval starts at 800 ms. The first 10 catches of each fish type reduce it by 5 ms each, up to 50 ms per type and 200 ms total.
- Each interval starts with one roll. The first 25 catches of each fish type add four percentage points per catch toward extra rolls. The shortest roll sets the interval.
- The basket is disabled by default. It can be enabled in debug.
- The cloud counter uses warm-white lettering with a soft blue-gray outline for visibility against the sky.
- The rainbow gradient spans the number and the words “rainbow fish” together.
