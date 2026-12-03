/**
 * The final ranking of a completed session, ready to show or export.
 * Pure logic: this file must not touch the DOM.
 *
 * Rank 1 is the best proposal. Ranks are 1..n: unique and without gaps,
 * because the ranking engine always produces a complete order.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  /**
   * Return { rows, comparisons } for a completed session, where every row
   * is { rank, proposal }. Throws when the ranking is not complete yet.
   */
  function build(session) {
    var view = Ranker.compare.current(session);

    if (!view.done) {
      throw new Error('The ranking is not complete yet');
    }

    return {
      comparisons: Ranker.session.comparisonCount(session),
      rows: view.ranking.map(function (proposal, index) {
        return { rank: index + 1, proposal: proposal };
      })
    };
  }

  Ranker.result = {
    build: build
  };
})(window);
