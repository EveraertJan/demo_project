/**
 * Ranking engine: merge-insertion sort (Ford-Johnson), driven one
 * comparison at a time, plus the seeded random helpers it relies on.
 * Pure logic: this file must not touch the DOM.
 *
 * The engine never holds state. Given the proposal IDs, the seed and the
 * answers so far, nextStep() replays the sort with those answers and stops
 * at the first comparison nobody has answered yet. That makes every step
 * reproducible and makes undo a matter of dropping the last answer.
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

  /**
   * Worst-case number of comparisons merge-insertion sort (Ford-Johnson)
   * needs for a list of this size:
   *
   *   sum over k = 1..n of ceil(log2(3k / 4))
   *
   * This matches the table in the product context (10 -> 22, 20 -> 62,
   * 30 -> 111, 50 -> 219, 100 -> 534).
   */
  function comparisonLimit(count) {
    var n = Math.max(0, Math.floor(count));
    var total = 0;

    for (var k = 1; k <= n; k += 1) {
      total += Math.max(0, Math.ceil(Math.log((3 * k) / 4) / Math.LN2));
    }

    return total;
  }

  /**
   * Jacobsthal-based group boundaries 1, 3, 5, 11, 21, 43, ...
   * Inserting the pending items in this order keeps every binary search
   * within a range of 2^k - 1 items, which is what makes the sort optimal.
   */
  function insertionBoundary(k) {
    return (Math.pow(2, k + 1) + (k % 2 === 0 ? 1 : -1)) / 3;
  }

  /**
   * Merge-insertion sort. Returns the items from worst to best.
   * `isBetter(a, b)` must return true when a is better than b.
   *
   * Every comparison involves an item whose position relative to the other
   * is still unknown, so no pair is asked twice and no pair is asked whose
   * order already follows from earlier answers.
   */
  function mergeInsertionSort(items, isBetter) {
    if (items.length < 2) {
      return items.slice();
    }

    // 1. Pair up and compare each pair once.
    var winners = [];
    var loserOf = Object.create(null);

    for (var i = 0; i + 1 < items.length; i += 2) {
      var first = items[i];
      var second = items[i + 1];

      if (isBetter(first, second)) {
        winners.push(first);
        loserOf[first] = second;
      } else {
        winners.push(second);
        loserOf[second] = first;
      }
    }

    var leftover = items.length % 2 === 1 ? items[items.length - 1] : null;

    // 2. Sort the winners recursively.
    var sortedWinners = mergeInsertionSort(winners, isBetter);

    // 3. The smallest winner's loser is below everything: it goes first.
    var chain = [loserOf[sortedWinners[0]]].concat(sortedWinners);

    // Pending items b2..bm, each known to be worse than its partner,
    // plus the leftover, which may land anywhere in the chain.
    var pending = [];

    for (var p = 1; p < sortedWinners.length; p += 1) {
      pending.push({ item: loserOf[sortedWinners[p]], bound: sortedWinners[p] });
    }

    if (leftover !== null) {
      pending.push({ item: leftover, bound: null });
    }

    // 4. Insert pending items in Jacobsthal order with binary search,
    //    only below their partner (everything above it is already known).
    var total = pending.length + 1;   // b1 is already in the chain

    for (var k = 2; insertionBoundary(k - 1) < total; k += 1) {
      var high = Math.min(insertionBoundary(k), total);
      var low = insertionBoundary(k - 1);

      for (var index = high; index > low; index -= 1) {
        var entry = pending[index - 2];
        var lo = 0;
        var hi = entry.bound === null ? chain.length : chain.indexOf(entry.bound);

        while (lo < hi) {
          var mid = (lo + hi) >>> 1;

          if (isBetter(entry.item, chain[mid])) {
            lo = mid + 1;
          } else {
            hi = mid;
          }
        }

        chain.splice(lo, 0, entry.item);
      }
    }

    return chain;
  }

  function pairKey(a, b) {
    return a < b ? a + '\u0000' + b : b + '\u0000' + a;
  }

  /**
   * Seeded left/right placement for a pair, so position bias averages out
   * while the same seed always shows a pair the same way round.
   */
  function placePair(a, b, seed) {
    var key = pairKey(a, b);
    var first = a < b ? a : b;
    var second = a < b ? b : a;
    var swap = createRandom(String(seed) + '|' + key)() < 0.5;

    return swap
      ? { leftId: second, rightId: first }
      : { leftId: first, rightId: second };
  }

  /**
   * Marker thrown inside the replay when an unanswered comparison is
   * reached. Never escapes nextStep().
   */
  function NeedAnswer(a, b) {
    this.a = a;
    this.b = b;
  }

  /**
   * Return the next step for these proposals:
   *   { done: false, pair: { leftId, rightId } }  the next comparison, or
   *   { done: true, ranking: [ids, best first] }  the final ranking.
   *
   * `ids` are unique proposal IDs, `seed` is the session seed and `answers`
   * are { leftId, rightId, winnerId } records. Answers for pairs the
   * engine does not ask are ignored.
   */
  function nextStep(ids, seed, answers) {
    var seen = Object.create(null);

    ids.forEach(function (id) {
      if (seen[id]) {
        throw new Error('Proposal IDs must be unique');
      }

      seen[id] = true;
    });

    var winnerOf = Object.create(null);

    (answers || []).forEach(function (answer) {
      winnerOf[pairKey(answer.leftId, answer.rightId)] = answer.winnerId;
    });

    var startOrder = shuffle(ids.map(String), seed);
    var sorted;

    try {
      sorted = mergeInsertionSort(startOrder, function (a, b) {
        var key = pairKey(a, b);

        if (!(key in winnerOf)) {
          throw new NeedAnswer(a, b);
        }

        return winnerOf[key] === a;
      });
    } catch (signal) {
      if (signal instanceof NeedAnswer) {
        return { done: false, pair: placePair(signal.a, signal.b, seed) };
      }

      throw signal;
    }

    return { done: true, ranking: sorted.reverse() };
  }

  Ranker.ranking = {
    hashSeed: hashSeed,
    createRandom: createRandom,
    shuffle: shuffle,
    comparisonLimit: comparisonLimit,
    mergeInsertionSort: mergeInsertionSort,
    nextStep: nextStep
  };
})(window);
