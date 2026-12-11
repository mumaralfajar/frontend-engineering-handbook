// File: src/demo.mjs
import { createMemoizer, createRateLimiter } from './closure-patterns.mjs';
import { detectCircularDependencies } from './esm-graph.mjs';
import {
  createCounterFactory,
  createStaleVsFreshHandler,
  demonstrateLexicalThis,
  demonstrateTdz,
} from './scope-and-this.mjs';

console.log('1. TDZ:', demonstrateTdz());
console.log('2. Detached vs Bound/Arrow this:', demonstrateLexicalThis());

const counter = createCounterFactory(10);
console.log('3. Private closure counter:', counter.increment(5), counter.value());

const staleSim = createStaleVsFreshHandler(0);
staleSim.clickStale();
staleSim.clickStale();
console.log('4a. Setelah 2 klik dengan stale snapshot:', staleSim.getCount());

const freshSim = createStaleVsFreshHandler(0);
freshSim.clickFresh();
freshSim.clickFresh();
console.log('4b. Setelah 2 klik dengan pembaruan terkini:', freshSim.getCount());

const limiter = createRateLimiter({ maxCalls: 2, windowMs: 1000 });
console.log('5. Rate limiter panggilan 1..3:', limiter().allowed, limiter().allowed, limiter().allowed);

const square = createMemoizer((n) => n * n);
square(9);
square(9);
console.log('6. Memoizer stats:', square.stats());

console.log(
  '7. Circular ESM:',
  detectCircularDependencies({
    'index.mjs': ['auth.mjs'],
    'auth.mjs': ['session.mjs'],
    'session.mjs': ['auth.mjs'],
  }),
);
