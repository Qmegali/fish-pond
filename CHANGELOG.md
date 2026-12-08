# Fish Pond changes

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
