/**
 * Entry point for the app.
 * Classic script, loaded after the core scripts; only this file touches the DOM.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker;

  function applyText() {
    var text = Ranker.text || {};

    if (typeof text.title === 'string') {
      document.title = text.title;
    }

    var nodes = document.querySelectorAll('[data-text]');

    Array.prototype.forEach.call(nodes, function (node) {
      var key = node.getAttribute('data-text');
      var value = text[key];

      if (typeof value === 'string') {
        node.textContent = value;
      }
    });
  }

  function setYear() {
    var nodes = document.querySelectorAll('[data-year]');
    var year = String(new Date().getFullYear());

    Array.prototype.forEach.call(nodes, function (node) {
      node.textContent = year;
    });
  }

  applyText();
  setYear();
})(window);
