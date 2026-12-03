/**
 * Session state: the proposals, the saved seed and the list of answers.
 * Pure logic: this file must not touch the DOM or browser storage.
 *
 * Every change returns a new session, so earlier states stay intact and
 * an answer can be removed again (undo) in a later ticket.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  /**
   * Start a session. `source` describes the imported file, for the export:
   * { columns, delimiter, fileName }. It is optional and kept unchanged.
   */
  function create(proposals, seed, source) {
    if (!Array.isArray(proposals)) {
      throw new TypeError('Proposals must be an array');
    }

    return {
      seed: String(seed),
      proposals: proposals.slice(),
      answers: [],
      source: source || null
    };
  }

  /**
   * A copy of the session with a different answer list.
   */
  function withAnswers(session, answers) {
    return {
      seed: session.seed,
      proposals: session.proposals.slice(),
      answers: answers,
      source: session.source || null
    };
  }

  /**
   * Record one judgement. The winner must be one of the two proposals in
   * the pair, so no other kind of answer can enter the session.
   */
  function addAnswer(session, answer) {
    var leftId = answer && answer.leftId;
    var rightId = answer && answer.rightId;
    var winnerId = answer && answer.winnerId;

    if (leftId === rightId) {
      throw new Error('A proposal cannot be compared with itself');
    }

    if (winnerId !== leftId && winnerId !== rightId) {
      throw new Error('The winner must be one of the compared proposals');
    }

    return withAnswers(session, session.answers.concat([{
      leftId: leftId,
      rightId: rightId,
      winnerId: winnerId
    }]));
  }

  function undoAnswer(session) {
    if (session.answers.length === 0) {
      return session;
    }

    return withAnswers(session, session.answers.slice(0, -1));
  }

  function comparisonCount(session) {
    return session.answers.length;
  }

  Ranker.session = {
    create: create,
    addAnswer: addAnswer,
    undoAnswer: undoAnswer,
    comparisonCount: comparisonCount
  };
})(window);
