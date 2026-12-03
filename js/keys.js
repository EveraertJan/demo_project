/**
 * Keyboard shortcuts for stamping.
 * Pure logic: this file must not touch the DOM. It only reads plain
 * key-event-like objects, so tests can pass simple objects.
 *
 *   ArrowLeft  -> stamp the left proposal
 *   ArrowRight -> stamp the right proposal
 *
 * Holding a key down makes the browser repeat it. The press tracker lets a
 * key count once, until it is released again.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  var SIDES = {
    ArrowLeft: 'left',
    ArrowRight: 'right'
  };

  /**
   * The side a key stamps, or null. Keys with a modifier are left alone,
   * so browser and system shortcuts (such as Alt + Left for "back") keep
   * working.
   */
  function sideForKey(event) {
    if (!event || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return null;
    }

    return Object.prototype.hasOwnProperty.call(SIDES, event.key) ? SIDES[event.key] : null;
  }

  /**
   * Track which keys are down. press() is true only for the first press
   * of a key; it is false again until that key is released.
   */
  function createPressTracker() {
    var down = Object.create(null);

    return {
      press: function (key) {
        if (down[key]) {
          return false;
        }

        down[key] = true;
        return true;
      },
      release: function (key) {
        delete down[key];
      },
      reset: function () {
        down = Object.create(null);
      }
    };
  }

  Ranker.keys = {
    sideForKey: sideForKey,
    createPressTracker: createPressTracker
  };
})(window);
