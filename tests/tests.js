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

  /* Importer */

  test('Importer maps headers case-insensitively and accepts aliases', function () {
    var result = Ranker.importer.importText('Naam;Beschrijving;STATUS\r\nA;B;1\r\nC;D;2');

    assert(result.ok);
    assertEqual(result.data.delimiter, ';');
    assertDeepEqual(result.data.columns.map(function (column) {
      return column.key;
    }), ['name', 'description', 'ranking']);
    assertEqual(result.data.proposals.length, 2);
    assertEqual(result.data.proposals[0].name, 'A');
    assertEqual(result.data.proposals[0].cells[2], '1');
  });

  test('Importer keeps extra columns and their values', function () {
    var result = Ranker.importer.importText(
      'name,description,class,email\nA,B,4A,a@example.com\nC,D,4B,c@example.com'
    );

    assert(result.ok, 'Expected the import to succeed');
    assertEqual(result.data.columns[2].header, 'class');
    assertDeepEqual(
      result.data.proposals[0].cells,
      ['A', 'B', '4A', 'a@example.com']
    );
  });

  test('Importer ignores existing ranking values', function () {
    var result = Ranker.importer.importText('name,description,ranking\nA,B,99\nC,D,1');

    assert(result.ok, 'Expected the import to succeed');
    assertEqual(result.data.proposals[0].ranking, undefined);
    assertDeepEqual(result.data.proposals[0].cells, ['A', 'B', '99']);
  });

  test('Importer ignores empty rows and gives every row a unique ID', function () {
    var result = Ranker.importer.importText('name,description\n\nA,B\n  ,  \nA,C');

    assert(result.ok);
    assertEqual(result.data.proposals.length, 2);
    assert(
      result.data.proposals[0].id !== result.data.proposals[1].id,
      'Expected two different internal IDs for two students with the same name'
    );
  });

  test('Importer reports a missing required column', function () {
    var result = Ranker.importer.importText('name,class\nA,4A');

    assertEqual(result.ok, false);
    assertEqual(result.error.code, 'missingColumns');
    assertDeepEqual(result.error.columns, ['description']);
  });

  test('Importer reports the row of an empty name', function () {
    var result = Ranker.importer.importText('name,description\nA,B\n,C');

    assertEqual(result.ok, false);
    assertEqual(result.error.code, 'emptyField');
    assertEqual(result.error.row, 3);
    assertEqual(result.error.field, 'name');
  });

  test('Importer reports the row of an empty description', function () {
    var result = Ranker.importer.importText('name,description\nA,B\nC, ');

    assertEqual(result.ok, false);
    assertEqual(result.error.code, 'emptyField');
    assertEqual(result.error.row, 3);
    assertEqual(result.error.field, 'description');
  });

  test('Importer rejects a file with fewer than two proposals', function () {
    var result = Ranker.importer.importText('name,description\nA,B');

    assertEqual(result.ok, false);
    assertEqual(result.error.code, 'tooFewProposals');
    assertEqual(result.error.count, 1);
  });

  test('Importer rejects a row with more values than columns', function () {
    var result = Ranker.importer.importText('name,description\nA,B,extra');

    assertEqual(result.ok, false);
    assertEqual(result.error.code, 'tooManyColumns');
    assertEqual(result.error.row, 2);
  });

  test('Importer rejects an empty file', function () {
    var result = Ranker.importer.importText('   \n\t ');

    assertEqual(result.ok, false);
    assertEqual(result.error.code, 'emptyFile');
  });

  test('Importer handles a BOM, accents and quoted line breaks', function () {
    var result = Ranker.importer.importText(
      '\uFEFFnaam,beschrijving\nAmélie,"Eerste regel\nTweede regel"\nNoor,Kort'
    );

    assert(result.ok);
    assertEqual(result.data.proposals[0].name, 'Amélie');
    assertEqual(result.data.proposals[0].description, 'Eerste regel\nTweede regel');
  });

  test('Importer rejects malformed CSV without importing part of it', function () {
    var result = Ranker.importer.importText('name,description\nA,"never closed');

    assertEqual(result.ok, false);
    assertEqual(result.error.code, 'parseError');
    assertEqual(result.data, undefined);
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

  test('Comparison limit matches the merge-insertion table', function () {
    assertEqual(Ranker.ranking.comparisonLimit(10), 22);
    assertEqual(Ranker.ranking.comparisonLimit(20), 62);
    assertEqual(Ranker.ranking.comparisonLimit(30), 111);
    assertEqual(Ranker.ranking.comparisonLimit(50), 219);
    assertEqual(Ranker.ranking.comparisonLimit(100), 534);
  });

  test('Comparison limit of two proposals is one', function () {
    assertEqual(Ranker.ranking.comparisonLimit(2), 1);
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

    // Machine-readable verdict for the CI workflow, which reads it from <body>.
    var allPassed = results.length > 0 && passed === results.length;
    document.body.setAttribute('data-result', allPassed ? 'pass' : 'fail');
  }

  applyText();
  render();
})(window);
