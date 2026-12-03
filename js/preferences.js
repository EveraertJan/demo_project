/**
 * Small user preferences that survive a reload, such as muting the stamp.
 * Pure logic: the storage object is passed in, so this file never touches
 * the DOM or a global, and tests can use a fake storage.
 *
 * Storage may be missing, full or blocked (private windows, file:// in
 * some browsers). Every read and write is guarded and falls back to the
 * default, so the app keeps working without it.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  var SOUND_MUTED_KEY = 'voorstelranker.soundMuted';

  function loadSoundMuted(storage) {
    try {
      return Boolean(storage) && storage.getItem(SOUND_MUTED_KEY) === 'true';
    } catch (error) {
      return false;
    }
  }

  /**
   * Save the setting. Returns true when it was stored.
   */
  function saveSoundMuted(storage, muted) {
    try {
      if (!storage) {
        return false;
      }

      storage.setItem(SOUND_MUTED_KEY, muted ? 'true' : 'false');
      return true;
    } catch (error) {
      return false;
    }
  }

  Ranker.preferences = {
    SOUND_MUTED_KEY: SOUND_MUTED_KEY,
    loadSoundMuted: loadSoundMuted,
    saveSoundMuted: saveSoundMuted
  };
})(window);
