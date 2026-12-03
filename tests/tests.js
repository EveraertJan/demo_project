/**
 * Plain JavaScript tests, run by opening tests/tests.html in a browser.
 * Core logic is loaded first; this file only reports the results in the page.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker;
  var results = [];

  function test(name, run) {
    try {
      run();
      results.push({ name: name, ok: true });
    } catch (error) {
      results.push({
        name: name,
        ok: false,
        message: error && error.message ? error.message : String(error)
      });
    }
  }

  function assert(condition, message) {
    if (!condition) {
      throw new Error(message || 'Expected the condition to be true');
    }
  }

  function assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(
        (message ? message + ': ' : '') +
        'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual)
      );
    }
  }

  function assertDeepEqual(actual, expected, message) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(
        (message ? message + ': ' : '') +
        'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual)
      );
    }
  }

  function assertThrows(run, message) {
    try {
      run();
    } catch (error) {
      return;
    }

    throw new Error(message || 'Expected the function to throw');
  }

  /* CSV */

  test('CSV parser reads comma-separated rows', function () {
    var result = Ranker.csv.parse('name,description\nA,"First proposal"');

    assertEqual(result.delimiter, ',');
    assertDeepEqual(result.rows, [
      ['name', 'description'],
      ['A', 'First proposal']
    ]);
  });

  test('CSV parser detects semicolons', function () {
    var result = Ranker.csv.parse('name;description\nA;"First proposal"');

    assertEqual(result.delimiter, ';');
    assertDeepEqual(result.rows, [
      ['name', 'description'],
      ['A', 'First proposal']
    ]);
  });

  test('CSV parser keeps delimiters, quotes and line breaks in quoted fields', function () {
    var result = Ranker.csv.parse('name,description\nA,"Hello, ""world""\nsecond line"');

    assertDeepEqual(result.rows, [
      ['name', 'description'],
      ['A', 'Hello, "world"\nsecond line']
    ]);
  });

  test('CSV parser strips a UTF-8 BOM', function () {
    var result = Ranker.csv.parse('\uFEFFname,description\nA,B');

    assertEqual(result.rows[0][0], 'name');
  });

  test('CSV parser ignores the empty record after a trailing line break', function () {
    var result = Ranker.csv.parse('name,description\r\nA,B\r\n');

    assertEqual(result.rows.length, 2);
  });

  test('CSV parser rejects an unterminated quoted field', function () {
    assertThrows(function () {
      Ranker.csv.parse('name,description\nA,"never closed');
    });
  });

  test('CSV writer quotes fields and round-trips', function () {
    var rows = [
      ['name', 'description'],
      ['A', 'Comma, quote " and\nline break']
    ];
    var written = Ranker.csv.stringify(rows, ',');
    var parsed = Ranker.csv.parse(written);

    assert(written.indexOf('"Comma, quote "" and\nline break"') !== -1);
    assertDeepEqual(parsed.rows, rows);
  });

  test('CSV writer escapes semicolons', function () {
    var written = Ranker.csv.stringify([['A', 'one; two']], ';');

    assertEqual(written, 'A;"one; two"\r\n');
  });

  /* Ranking */

  test('Seeded random generator is reproducible', function () {
    var first = Ranker.ranking.createRandom('seed-1');
    var second = Ranker.ranking.createRandom('seed-1');

    for (var i = 0; i < 5; i += 1) {
      assertEqual(first(), second());
    }
  });

  test('Shuffle is deterministic for the same seed', function () {
    var items = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

    assertDeepEqual(
      Ranker.ranking.shuffle(items, 'same-seed'),
      Ranker.ranking.shuffle(items, 'same-seed')
    );
  });

  test('Different seeds give a different shuffle', function () {
    var items = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

    assert(
      JSON.stringify(Ranker.ranking.shuffle(items, 'seed-a')) !==
        JSON.stringify(Ranker.ranking.shuffle(items, 'seed-b')),
      'Expected different seeds to shuffle differently'
    );
  });

  test('Shuffle keeps every item and leaves the input alone', function () {
    var items = ['a', 'b', 'c', 'd', 'e'];
    var shuffled = Ranker.ranking.shuffle(items, 'keep-all');

    assertDeepEqual(items, ['a', 'b', 'c', 'd', 'e']);
    assertDeepEqual(shuffled.slice().sort(), ['a', 'b', 'c', 'd', 'e']);
  });

  /* Session */

  test('Session starts with proposals, a seed and no answers', function () {
    var session = Ranker.session.create([{ id: 'a' }, { id: 'b' }], 'seed-1');

    assertEqual(session.seed, 'seed-1');
    assertEqual(session.proposals.length, 2);
    assertDeepEqual(session.answers, []);
  });

  test('Session records an answer without changing the old session', function () {
    var session = Ranker.session.create([{ id: 'a' }, { id: 'b' }], 'seed-1');
    var updated = Ranker.session.addAnswer(session, {
      leftId: 'a',
      rightId: 'b',
      winnerId: 'b'
    });

    assertEqual(session.answers.length, 0);
    assertDeepEqual(updated.answers, [{ leftId: 'a', rightId: 'b', winnerId: 'b' }]);
  });

  test('Session rejects a winner outside the pair', function () {
    var session = Ranker.session.create([{ id: 'a' }, { id: 'b' }], 'seed-1');

    assertThrows(function () {
      Ranker.session.addAnswer(session, {
        leftId: 'a',
        rightId: 'b',
        winnerId: 'c'
      });
    });
  });

  test('Undo removes the last answer only', function () {
    var session = Ranker.session.create([{ id: 'a' }, { id: 'b' }, { id: 'c' }], 'seed-1');
    var first = Ranker.session.addAnswer(session, {
      leftId: 'a',
      rightId: 'b',
      winnerId: 'a'
    });
    var second = Ranker.session.addAnswer(first, {
      leftId: 'a',
      rightId: 'c',
      winnerId: 'c'
    });

    assertEqual(second.answers.length, 2);
    assertEqual(Ranker.session.undoAnswer(second).answers.length, 1);
    assertEqual(Ranker.session.undoAnswer(second).answers[0].winnerId, 'a');
  });

  test('Undo does nothing on an empty session', function () {
    var session = Ranker.session.create([{ id: 'a' }, { id: 'b' }], 'seed-1');

    assertEqual(Ranker.session.undoAnswer(session), session);
  });

  test('Comparison count follows the recorded answers', function () {
    var session = Ranker.session.create([{ id: 'a' }, { id: 'b' }], 'seed-1');
    var updated = Ranker.session.addAnswer(session, {
      leftId: 'a',
      rightId: 'b',
      winnerId: 'a'
    });

    assertEqual(Ranker.session.comparisonCount(session), 0);
    assertEqual(Ranker.session.comparisonCount(updated), 1);
  });

  function applyText() {
    var text = Ranker.text;
    document.title = text.testsTitle;

    var nodes = document.querySelectorAll('[data-text]');

    Array.prototype.forEach.call(nodes, function (node) {
      var key = node.getAttribute('data-text');
      var value = text[key];

      if (typeof value === 'string') {
        node.textContent = value;
      }
    });
  }

  function render() {
    var passed = results.filter(function (result) {
      return result.ok;
    }).length;
    var summary = document.querySelector('[data-test-summary]');
    var list = document.querySelector('[data-test-results]');

    summary.textContent = Ranker.text.testsSummary(passed, results.length);
    summary.classList.add(passed === results.length ? 'test-summary--pass' : 'test-summary--fail');

    results.forEach(function (result) {
      var item = document.createElement('li');
      var status = document.createElement('span');
      var name = document.createElement('span');

      item.className = 'test-results__item ' +
        (result.ok ? 'test-results__item--pass' : 'test-results__item--fail');
      status.className = 'test-results__status';
      status.textContent = result.ok
        ? Ranker.text.testPassedLabel
        : Ranker.text.testFailedLabel;
      name.className = 'test-results__name';
      name.textContent = result.name;

      item.appendChild(status);
      item.appendChild(name);

      if (!result.ok) {
        var error = document.createElement('span');
        error.className = 'test-results__error';
        error.textContent = result.message;
        item.appendChild(error);
      }

      list.appendChild(item);
    });

    document.documentElement.setAttribute('data-tests-passed', String(passed));
    document.documentElement.setAttribute('data-tests-total', String(results.length));
  }

  applyText();
  render();
})(window);
