/**
 * Ranking helpers: a seeded random generator and a deterministic shuffle.
 * Pure logic: this file must not touch the DOM.
 *
 * The comparison engine itself is added in a later ticket; the seed and
 * shuffle are the shared foundation for a reproducible order and placement.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  /**
   * Turn any seed (for example a string stored with a session) into an
   * unsigned 32-bit integer. FNV-1a keeps this stable across browsers.
   */
  function hashSeed(seed) {
    var text = String(seed == null ? '' : seed);
    var hash = 2166136261;

    for (var i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    return hash >>> 0;
  }

  /**
   * Mulberry32: a small, fast random generator that always produces the
   * same sequence for the same seed.
   */
  function createRandom(seed) {
    var state = hashSeed(seed);

    return function random() {
      state = (state + 0x6d2b79f5) >>> 0;
      var value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Fisher-Yates shuffle on a copy of the list. The same list and seed
   * always give the same order; the input is left untouched.
   */
  function shuffle(items, seed) {
    var result = items.slice();
    var random = createRandom(seed);

    for (var i = result.length - 1; i > 0; i -= 1) {
      var j = Math.floor(random() * (i + 1));
      var swap = result[i];
      result[i] = result[j];
      result[j] = swap;
    }

    return result;
  }

  Ranker.ranking = {
    hashSeed: hashSeed,
    createRandom: createRandom,
    shuffle: shuffle
  };
})(window);
