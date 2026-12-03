/**
 * How far the ranking is: comparisons done, the most that can still come,
 * and a percentage for the progress bar.
 * Pure logic: this file must not touch the DOM.
 *
 * "Maximum remaining" is the merge-insertion worst case for this many
 * proposals minus the comparisons already made. It drops by exactly one
 * per answer, so it never increases (except after undo), and it is at
 * least 1 while the ranking is unfinished. The ranking may finish before
 * the worst case; then the remaining count is 0 and the bar is 100%.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  /**
   * The progress bar is made of this many whole pixel segments. A segment
   * is either fully lit or off, never cut in half.
   */
  var SEGMENTS = 40;

  /**
   * Return { done, remaining, percent, segments, complete } for a session.
   * `segments` is the number of lit segments: whole numbers only, and all
   * of them only when the ranking is complete.
   */
  function measure(session) {
    var done = Ranker.session.comparisonCount(session);
    var complete = Ranker.compare.current(session).done;

    if (complete) {
      return { done: done, remaining: 0, percent: 100, segments: SEGMENTS, complete: true };
    }

    var limit = Ranker.ranking.comparisonLimit(session.proposals.length);
    var remaining = Math.max(1, limit - done);

    // Below 100 until the ranking is really complete.
    var percent = Math.min(99, Math.floor((done * 100) / (done + remaining)));

    // Round down, so the last segment only lights up at the very end.
    var segments = Math.min(SEGMENTS - 1, Math.floor((done * SEGMENTS) / (done + remaining)));

    return {
      done: done,
      remaining: remaining,
      percent: percent,
      segments: segments,
      complete: false
    };
  }

  Ranker.meter = {
    SEGMENTS: SEGMENTS,
    measure: measure
  };
})(window);
