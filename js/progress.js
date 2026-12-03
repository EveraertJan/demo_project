/**
 * Save and restore ranking progress in local storage.
 * Pure logic: the storage object is passed in, so this file never touches
 * the DOM or a global, and tests can use a fake storage.
 *
 * What is stored: the proposals, the seed, the answers and the import
 * source (columns, delimiter, file name). That is everything needed to
 * replay the ranking engine to exactly the same point.
 *
 * Storage may be missing, blocked, full or hold something unreadable.
 * Nothing here throws: every call reports what happened instead.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  var SESSION_KEY = 'voorstelranker.session';
  var VERSION = 1;
  var PROBE_KEY = 'voorstelranker.probe';

  function isAvailable(storage) {
    try {
      if (!storage) {
        return false;
      }

      storage.setItem(PROBE_KEY, '1');
      storage.removeItem(PROBE_KEY);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Save the session. Returns true when it was stored.
   */
  function save(storage, session) {
    try {
      if (!storage || !session) {
        return false;
      }

      storage.setItem(SESSION_KEY, JSON.stringify({
        version: VERSION,
        seed: session.seed,
        proposals: session.proposals,
        answers: session.answers,
        source: session.source || null
      }));
      return true;
    } catch (error) {
      return false;
    }
  }

  function isString(value) {
    return typeof value === 'string';
  }

  function validProposals(proposals) {
    if (!Array.isArray(proposals) || proposals.length < 2) {
      return null;
    }

    var ids = Object.create(null);

    for (var i = 0; i < proposals.length; i += 1) {
      var proposal = proposals[i];

      if (!proposal || !isString(proposal.id) || ids[proposal.id] ||
          !isString(proposal.name) || !isString(proposal.description)) {
        return null;
      }

      if (proposal.cells !== undefined &&
          (!Array.isArray(proposal.cells) || !proposal.cells.every(isString))) {
        return null;
      }

      ids[proposal.id] = true;
    }

    return ids;
  }

  function validAnswers(answers, ids) {
    return Array.isArray(answers) && answers.every(function (answer) {
      return answer &&
        ids[answer.leftId] === true &&
        ids[answer.rightId] === true &&
        answer.leftId !== answer.rightId &&
        (answer.winnerId === answer.leftId || answer.winnerId === answer.rightId);
    });
  }

  function validSource(source) {
    if (source === null || source === undefined) {
      return true;
    }

    return typeof source === 'object' &&
      Array.isArray(source.columns) &&
      source.columns.every(function (column) {
        return column && isString(column.header);
      }) &&
      (source.delimiter === ',' || source.delimiter === ';') &&
      isString(source.fileName);
  }

  /**
   * Read the saved session. Returns one of:
   *   { status: 'none' }                  nothing saved
   *   { status: 'ok', session }           a usable session
   *   { status: 'corrupt' }               something saved, but unusable
   *   { status: 'unavailable' }           storage cannot be read
   */
  function load(storage) {
    var raw;

    try {
      if (!storage) {
        return { status: 'unavailable' };
      }

      raw = storage.getItem(SESSION_KEY);
    } catch (error) {
      return { status: 'unavailable' };
    }

    if (raw === null || raw === undefined) {
      return { status: 'none' };
    }

    var data;

    try {
      data = JSON.parse(raw);
    } catch (error) {
      return { status: 'corrupt' };
    }

    if (!data || data.version !== VERSION || !isString(data.seed)) {
      return { status: 'corrupt' };
    }

    var ids = validProposals(data.proposals);

    if (!ids || !validAnswers(data.answers, ids) || !validSource(data.source)) {
      return { status: 'corrupt' };
    }

    var session = {
      seed: data.seed,
      proposals: data.proposals,
      answers: data.answers,
      source: data.source || null
    };

    // Last check: the engine must be able to replay these answers.
    try {
      Ranker.compare.current(session);
    } catch (error) {
      return { status: 'corrupt' };
    }

    return { status: 'ok', session: session };
  }

  /**
   * Remove all stored student data. Returns true when storage was cleared.
   */
  function clear(storage) {
    try {
      if (!storage) {
        return false;
      }

      storage.removeItem(SESSION_KEY);
      return true;
    } catch (error) {
      return false;
    }
  }

  Ranker.progress = {
    SESSION_KEY: SESSION_KEY,
    VERSION: VERSION,
    isAvailable: isAvailable,
    save: save,
    load: load,
    clear: clear
  };
})(window);
