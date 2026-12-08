# Fastest Prefix Finder in Node 22

[![Competition](https://make.fun/badge/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7.svg)](https://make.fun/c/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7)
[![Rank](https://make.fun/badge/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7/Bourbaki0404/fastest-prefix-node22/rank.svg)](https://make.fun/c/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7)
[![Reward](https://make.fun/badge/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7/Bourbaki0404/fastest-prefix-node22/reward.svg)](https://make.fun/c/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7)

Ultra-fast, zero-allocation Node.js 22 solution for [Fastest Prefix Finder in Node 22](https://make.fun/c/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7) on [make.fun](https://make.fun).

## Approach

1. **Zero-Amaro / Zero-ESM Startup**: `main.ts` delegates in a single CommonJS line (`require('./s.cjs')`) to pure JavaScript `s.cjs` using `process.getBuiltinModule('fs')`, eliminating both ESM graph loading and full-file TypeScript stripping overhead.
2. **8-Code-Point Bucketing**: Any prefix of `>= 8` Unicode code points with maximum line count `M` must belong to an 8-code-point prefix bucket of size exactly `M`, and its longest extension with count `M` is the Longest Common Prefix (LCP) of all lines in that bucket. Lines shorter than 8 code points and non-maximal buckets are never expanded.
3. **100% Raw UTF-8 Bytes**: Exploits UTF-8 self-synchronization (counting leading bytes `(b & 0xC0) !== 0x80`) and UTF-8 order-preservation (byte order === Unicode code-point order) with zero string decoding.
4. **C++ SIMD LCP & Line Scanning**: Uses `Buffer.prototype.indexOf(10)` (`memchr`) for line splitting and binary-search `Buffer.prototype.compare` (`memcmp`) for long-line LCP computation, with UTF-8 code-point boundary rollback and O(1) unique-winner fast path.

## Local Benchmark (5 Public Examples)

- **Correctness**: 5/5 (100/100 points, byte-for-byte reproducible via `grade-local --driver process`) + 48/48 edge-case and randomized Unicode fuzz tests.
- **Net CPU time (`RUSAGE_CHILDREN` over null entry)**: **~36.8 ms** total across all 5 examples (~7.4 ms/case), **9.4x faster** than a plain per-character Trie baseline (~347.4 ms net CPU).

## License

MIT
