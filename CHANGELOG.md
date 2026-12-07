# Fish Pond changes

## December 6, 2026

- The maximum spawn interval starts at 8 seconds. It drops by 200 ms per catch for the first 10 catches, 50 ms for the next 20, and 20 ms for the next 50, settling at 4 seconds.
- The minimum spawn interval starts at 800 ms. The first 10 catches of each fish type reduce it by 5 ms each, up to 50 ms per type and 200 ms total.
- Each interval starts with one roll. The first 25 catches of each fish type add four percentage points per catch toward extra rolls. The shortest roll sets the interval.
- The basket is disabled by default. It can be enabled in debug.
- The cloud counter uses warm-white lettering with a soft blue-gray outline for visibility against the sky.
- The rainbow gradient spans the number and the words “rainbow fish” together.
