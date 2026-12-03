/**
 * The compare flow: which two proposals to show next, and how a choice
 * changes the session.
 * Pure logic: this file must not touch the DOM.
 *
 * The ranking engine works with proposal IDs. This module turns its steps
 * into the full proposals the screen needs and only accepts a winner from
 * the pair that is on screen, so a stale or spoofed answer cannot enter
 * the session.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  function proposalsById(proposals) {
    var byId = Object.create(null);

    proposals.forEach(function (proposal) {
      if (byId[proposal.id]) {
        throw new Error('Proposal IDs must be unique');
      }

      byId[proposal.id] = proposal;
    });

    return byId;
  }

  /**
   * What the screen should show for this session:
   *   { done: false, left, right }        two full proposals to compare, or
   *   { done: true, ranking }             full proposals, best first.
   */
  function current(session) {
    if (!session || !Array.isArray(session.proposals)) {
      throw new TypeError('A session with proposals is required');
    }

    var byId = proposalsById(session.proposals);
    var ids = session.proposals.map(function (proposal) {
      return proposal.id;
    });
    var step = Ranker.ranking.nextStep(ids, session.seed, session.answers);

    if (step.done) {
      return {
        done: true,
        ranking: step.ranking.map(function (id) {
          return byId[id];
        })
      };
    }

    return {
      done: false,
      left: byId[step.pair.leftId],
      right: byId[step.pair.rightId]
    };
  }

  /**
   * Record the choice for the pair currently on screen and return the new
   * session. The winner must be one of those two proposals.
   */
  function answer(session, winnerId) {
    var view = current(session);

    if (view.done) {
      throw new Error('The ranking is already complete');
    }

    if (winnerId !== view.left.id && winnerId !== view.right.id) {
      throw new Error('The winner must be one of the current pair');
    }

    return Ranker.session.addAnswer(session, {
      leftId: view.left.id,
      rightId: view.right.id,
      winnerId: winnerId
    });
  }

  /**
   * Remove the last answer. The engine replays the remaining answers, so
   * the previous pair comes back, in the same left/right positions
   * (placement depends only on the seed and the pair). Undo never adds an
   * answer; with no answers it returns the session unchanged.
   */
  function undo(session) {
    return Ranker.session.undoAnswer(session);
  }

  Ranker.compare = {
    current: current,
    answer: answer,
    undo: undo
  };
})(window);
