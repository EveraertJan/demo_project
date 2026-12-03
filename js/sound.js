/**
 * The stamp sound, synthesised at runtime with the Web Audio API.
 * No audio file is loaded, so there is no third-party asset or licence.
 *
 * A low sine "thump" that drops in pitch, plus a very short burst of
 * filtered noise for the paper slap. If Web Audio is unavailable, play()
 * does nothing.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};
  var context = null;

  function getContext() {
    var AudioContextClass = global.AudioContext || global.webkitAudioContext;

    if (!AudioContextClass) {
      return null;
    }

    if (!context) {
      context = new AudioContextClass();
    }

    // Browsers start the context suspended until a user gesture.
    if (context.state === 'suspended' && typeof context.resume === 'function') {
      context.resume();
    }

    return context;
  }

  function thump(ctx, start) {
    var oscillator = ctx.createOscillator();
    var gain = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(150, start);
    oscillator.frequency.exponentialRampToValueAtTime(50, start + 0.12);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.7, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.18);
  }

  function slap(ctx, start) {
    var length = Math.floor(ctx.sampleRate * 0.05);
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);

    for (var i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    var source = ctx.createBufferSource();
    var filter = ctx.createBiquadFilter();
    var gain = ctx.createGain();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, start);

    gain.gain.setValueAtTime(0.35, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.05);

    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(start);
  }

  /**
   * Play the stamp sound after `delayMs` milliseconds.
   */
  function play(delayMs) {
    try {
      var ctx = getContext();

      if (!ctx) {
        return;
      }

      var start = ctx.currentTime + Math.max(0, delayMs || 0) / 1000;

      thump(ctx, start);
      slap(ctx, start);
    } catch (error) {
      // Sound is optional; never let it break a choice.
    }
  }

  Ranker.sound = {
    play: play
  };
})(window);
