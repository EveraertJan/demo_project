/**
 * Timing of the stamp animation, in milliseconds after the click.
 * Pure logic: this file must not touch the DOM.
 *
 *   0 ........ landAt     the stamp comes down; the imprint and sound appear
 *   leaveAt .. swapAt     both dossiers slide away
 *   swapAt ... readyAt    the next pair slides in; input is accepted again
 *
 * The CSS animation durations in style.css follow these numbers.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  /** The acceptance limit from click to a usable next pair. */
  var MAX_TOTAL = 600;

  var DURATIONS = {
    stamp: 240,     // stamp drops, lands at 55%, lifts again
    slideOut: 150,
    slideIn: 170
  };

  /**
   * Return the moments of one stamp sequence. With reduced motion every
   * moment is 0, so the next pair replaces the current one instantly.
   */
  function timeline(reducedMotion) {
    if (reducedMotion) {
      return { landAt: 0, leaveAt: 0, swapAt: 0, readyAt: 0 };
    }

    var landAt = Math.round(DURATIONS.stamp * 0.55);
    var leaveAt = DURATIONS.stamp;
    var swapAt = leaveAt + DURATIONS.slideOut;
    var readyAt = swapAt + DURATIONS.slideIn;

    return { landAt: landAt, leaveAt: leaveAt, swapAt: swapAt, readyAt: readyAt };
  }

  Ranker.stamp = {
    MAX_TOTAL: MAX_TOTAL,
    DURATIONS: DURATIONS,
    timeline: timeline
  };
})(window);
