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

  /* Ranking engine */

  function makeIds(count) {
    var ids = [];

    for (var i = 1; i <= count; i += 1) {
      ids.push('p' + i);
    }

    return ids;
  }

  /**
   * A hidden "true" order, best first, and a judge that answers from it.
   */
  function hiddenJudge(ids, seed) {
    var bestFirst = Ranker.ranking.shuffle(ids, 'hidden-' + seed);
    var position = {};

    bestFirst.forEach(function (id, index) {
      position[id] = index;
    });

    return {
      bestFirst: bestFirst,
      isBetter: function (a, b) {
        return position[a] < position[b];
      }
    };
  }

  /**
   * Wrap a judge so it records every question and fails on a repeated
   * pair or on a pair whose order already follows from earlier answers.
   */
  function strictJudge(isBetter) {
    var beats = {};
    var asked = {};
    var count = 0;

    function reaches(from, to) {
      var stack = [from];
      var visited = {};

      while (stack.length > 0) {
        var node = stack.pop();

        if (node === to) {
          return true;
        }

        if (visited[node]) {
          continue;
        }

        visited[node] = true;
        (beats[node] || []).forEach(function (next) {
          stack.push(next);
        });
      }

      return false;
    }

    return {
      count: function () {
        return count;
      },
      isBetter: function (a, b) {
        var key = a < b ? a + '|' + b : b + '|' + a;

        assert(a !== b, 'Compared ' + a + ' with itself');
        assert(!asked[key], 'Asked the pair ' + key + ' twice');
        assert(
          !reaches(a, b) && !reaches(b, a),
          'Asked the pair ' + key + ' although its order was already known'
        );

        asked[key] = true;
        count += 1;

        var result = isBetter(a, b);
        var winner = result ? a : b;
        var loser = result ? b : a;

        beats[winner] = (beats[winner] || []).concat([loser]);
        return result;
      }
    };
  }

  /**
   * Answer every pair nextStep() asks, using the judge, until done.
   */
  function runSession(ids, seed, isBetter) {
    var answers = [];
    var pairs = [];
    var step = Ranker.ranking.nextStep(ids, seed, answers);

    while (!step.done) {
      var pair = step.pair;

      assert(pair.leftId !== pair.rightId, 'A pair must hold two proposals');
      assert(ids.indexOf(pair.leftId) !== -1 && ids.indexOf(pair.rightId) !== -1,
        'A pair must only hold known proposals');
      assert(pairs.length <= Ranker.ranking.comparisonLimit(ids.length),
        'Asked more questions than the comparison limit');

      pairs.push(pair);
      answers.push({
        leftId: pair.leftId,
        rightId: pair.rightId,
        winnerId: isBetter(pair.leftId, pair.rightId) ? pair.leftId : pair.rightId
      });
      step = Ranker.ranking.nextStep(ids, seed, answers);
    }

    return { ranking: step.ranking, pairs: pairs };
  }

  function permutations(items) {
    if (items.length <= 1) {
      return [items.slice()];
    }

    var result = [];

    items.forEach(function (item, index) {
      var rest = items.slice(0, index).concat(items.slice(index + 1));

      permutations(rest).forEach(function (tail) {
        result.push([item].concat(tail));
      });
    });

    return result;
  }

  test('Merge-insertion sort ranks every size from 2 to 100 within the limit', function () {
    for (var n = 2; n <= 100; n += 1) {
      for (var round = 0; round < 3; round += 1) {
        var ids = makeIds(n);
        var judge = hiddenJudge(ids, n + '-' + round);
        var strict = strictJudge(judge.isBetter);
        var worstFirst = Ranker.ranking.mergeInsertionSort(
          Ranker.ranking.shuffle(ids, 'start-' + n + '-' + round),
          strict.isBetter
        );

        assertDeepEqual(worstFirst.reverse(), judge.bestFirst, 'Wrong ranking for n = ' + n);
        assert(
          strict.count() <= Ranker.ranking.comparisonLimit(n),
          'n = ' + n + ' needed ' + strict.count() + ' comparisons, limit ' +
            Ranker.ranking.comparisonLimit(n)
        );
      }
    }
  });

  test('Merge-insertion sort reaches exactly the worst case for n = 2 to 7', function () {
    for (var n = 2; n <= 7; n += 1) {
      var ids = makeIds(n);
      var worst = 0;

      permutations(ids).forEach(function (bestFirst) {
        var position = {};
        var count = 0;

        bestFirst.forEach(function (id, index) {
          position[id] = index;
        });

        Ranker.ranking.mergeInsertionSort(ids, function (a, b) {
          count += 1;
          return position[a] < position[b];
        });

        worst = Math.max(worst, count);
      });

      assertEqual(worst, Ranker.ranking.comparisonLimit(n), 'Worst case for n = ' + n);
    }
  });

  test('Next step replays answers to the correct ranking', function () {
    [2, 3, 5, 10, 21, 30, 50].forEach(function (n) {
      var ids = makeIds(n);
      var judge = hiddenJudge(ids, 'replay-' + n);
      var strict = strictJudge(judge.isBetter);
      var result = runSession(ids, 'seed-' + n, strict.isBetter);

      assertDeepEqual(result.ranking, judge.bestFirst, 'Wrong ranking for n = ' + n);
      assert(result.pairs.length <= Ranker.ranking.comparisonLimit(n),
        'Too many comparisons for n = ' + n);
    });
  });

  test('Next step gives the same pairs for the same input, seed and answers', function () {
    var ids = makeIds(12);
    var judge = hiddenJudge(ids, 'deterministic');
    var first = runSession(ids, 'same-seed', judge.isBetter);
    var second = runSession(ids, 'same-seed', judge.isBetter);

    assertDeepEqual(first.pairs, second.pairs);
    assertDeepEqual(first.ranking, second.ranking);
  });

  test('Next step shuffles start order and left/right placement by seed', function () {
    var ids = makeIds(30);
    var judge = hiddenJudge(ids, 'placement');
    var first = runSession(ids, 'seed-a', judge.isBetter);
    var second = runSession(ids, 'seed-b', judge.isBetter);
    var leftIsLower = 0;

    first.pairs.forEach(function (pair) {
      if (pair.leftId < pair.rightId) {
        leftIsLower += 1;
      }
    });

    assert(leftIsLower > 0 && leftIsLower < first.pairs.length,
      'Expected both left/right placements to occur');
    assert(JSON.stringify(first.pairs) !== JSON.stringify(second.pairs),
      'Expected different seeds to give different pairs');
    assertDeepEqual(first.ranking, second.ranking);
  });

  test('Next step is done at once for fewer than two proposals', function () {
    assertDeepEqual(Ranker.ranking.nextStep(['p1'], 'seed', []), { done: true, ranking: ['p1'] });
    assertDeepEqual(Ranker.ranking.nextStep([], 'seed', []), { done: true, ranking: [] });
  });

  test('Next step rejects duplicate proposal IDs', function () {
    assertThrows(function () {
      Ranker.ranking.nextStep(['p1', 'p1'], 'seed', []);
    });
  });

  /* Compare flow */

  function proposalList(count) {
    var proposals = [];

    for (var i = 1; i <= count; i += 1) {
      proposals.push({
        id: 'p' + i,
        name: 'Student ' + i,
        description: 'Description of proposal ' + i
      });
    }

    return proposals;
  }

  test('Compare shows two different full proposals first', function () {
    var proposals = proposalList(5);
    var session = Ranker.session.create(proposals, 'compare-start');
    var view = Ranker.compare.current(session);

    assertEqual(view.done, false);
    assert(view.left.id !== view.right.id, 'Expected two different proposals');
    assert(view.left.name && view.left.description, 'Expected the full left proposal');
    assert(view.right.name && view.right.description, 'Expected the full right proposal');
    assert(proposals.indexOf(view.left) !== -1 && proposals.indexOf(view.right) !== -1,
      'Expected proposals from the session');
    assertEqual(session.answers.length, 0);
  });

  test('Compare records the shown pair and moves to the next one', function () {
    var session = Ranker.session.create(proposalList(4), 'compare-answer');
    var view = Ranker.compare.current(session);
    var updated = Ranker.compare.answer(session, view.left.id);
    var next = Ranker.compare.current(updated);

    assertDeepEqual(updated.answers[0], {
      leftId: view.left.id,
      rightId: view.right.id,
      winnerId: view.left.id
    });
    assertEqual(session.answers.length, 0);
    assert(next.left.id !== next.right.id, 'Expected a fresh pair');
  });

  test('Compare rejects a winner outside the shown pair', function () {
    var session = Ranker.session.create(proposalList(3), 'compare-foreign');
    var view = Ranker.compare.current(session);
    var outsider = 'p1';

    if (view.left.id === outsider || view.right.id === outsider) {
      outsider = 'p2';
    }

    if (view.left.id === outsider || view.right.id === outsider) {
      outsider = 'p3';
    }

    assertThrows(function () {
      Ranker.compare.answer(session, outsider);
    });
  });

  test('Compare rejects an answer once the ranking is complete', function () {
    var session = Ranker.session.create(proposalList(2), 'compare-done');
    var view = Ranker.compare.current(session);
    var done = Ranker.compare.answer(session, view.right.id);

    assertEqual(Ranker.compare.current(done).done, true);
    assertThrows(function () {
      Ranker.compare.answer(done, view.left.id);
    });
  });

  test('Compare reaches the hidden ranking within the comparison limit', function () {
    [2, 3, 10, 30].forEach(function (n) {
      var proposals = proposalList(n);
      var judge = hiddenJudge(proposals.map(function (proposal) {
        return proposal.id;
      }), 'compare-' + n);
      var session = Ranker.session.create(proposals, 'compare-seed-' + n);
      var view = Ranker.compare.current(session);

      while (!view.done) {
        var winnerId = judge.isBetter(view.left.id, view.right.id)
          ? view.left.id
          : view.right.id;

        session = Ranker.compare.answer(session, winnerId);
        view = Ranker.compare.current(session);
      }

      assertDeepEqual(
        view.ranking.map(function (proposal) {
          return proposal.id;
        }),
        judge.bestFirst,
        'Wrong ranking for n = ' + n
      );
      assert(
        session.answers.length <= Ranker.ranking.comparisonLimit(n),
        'Too many comparisons for n = ' + n
      );
    });
  });

  test('Compare asks the same pair every time for the same session', function () {
    var session = Ranker.session.create(proposalList(8), 'compare-repeat');
    var first = Ranker.compare.current(session);
    var second = Ranker.compare.current(session);

    assertDeepEqual(first, second);
  });

  /* Undo */

  function pairOf(view) {
    return { leftId: view.left.id, rightId: view.right.id };
  }

  test('Undo restores the previous pair in the same left/right positions', function () {
    var session = Ranker.session.create(proposalList(9), 'undo-same');

    for (var i = 0; i < 6; i += 1) {
      var before = Ranker.compare.current(session);
      var answered = Ranker.compare.answer(session, i % 2 === 0 ? before.left.id : before.right.id);
      var restored = Ranker.compare.current(Ranker.compare.undo(answered));

      assertDeepEqual(pairOf(restored), pairOf(before), 'After answer ' + (i + 1));
      session = answered;
    }
  });

  test('Undo can be repeated back to the first comparison', function () {
    var session = Ranker.session.create(proposalList(7), 'undo-repeat');
    var first = pairOf(Ranker.compare.current(session));

    for (var i = 0; i < 5; i += 1) {
      session = Ranker.compare.answer(session, Ranker.compare.current(session).left.id);
    }

    for (var j = 0; j < 5; j += 1) {
      session = Ranker.compare.undo(session);
    }

    assertEqual(session.answers.length, 0);
    assertDeepEqual(pairOf(Ranker.compare.current(session)), first);
    assertEqual(Ranker.compare.undo(session), session, 'Nothing left to undo');
  });

  test('Undo from the final ranking goes back to the last pair', function () {
    var session = Ranker.session.create(proposalList(5), 'undo-result');
    var lastPair = null;
    var view = Ranker.compare.current(session);

    while (!view.done) {
      lastPair = pairOf(view);
      session = Ranker.compare.answer(session, view.right.id);
      view = Ranker.compare.current(session);
    }

    var back = Ranker.compare.current(Ranker.compare.undo(session));

    assertEqual(back.done, false);
    assertDeepEqual(pairOf(back), lastPair);
  });

  test('Undo only removes the last answer and never adds one', function () {
    var session = Ranker.session.create(proposalList(6), 'undo-only');

    for (var i = 0; i < 4; i += 1) {
      session = Ranker.compare.answer(session, Ranker.compare.current(session).right.id);
    }

    var undone = Ranker.compare.undo(session);

    assertEqual(undone.answers.length, session.answers.length - 1);
    assertDeepEqual(undone.answers, session.answers.slice(0, -1));
    assertEqual(session.answers.length, 4, 'The old session is left unchanged');
  });

  test('Ctrl+Z and Cmd+Z are undo; Shift or Alt are not', function () {
    assertEqual(Ranker.keys.isUndo({ key: 'z', ctrlKey: true }), true);
    assertEqual(Ranker.keys.isUndo({ key: 'z', metaKey: true }), true);
    assertEqual(Ranker.keys.isUndo({ key: 'Z', ctrlKey: true }), true);
    assertEqual(Ranker.keys.isUndo({ key: 'z' }), false);
    assertEqual(Ranker.keys.isUndo({ key: 'z', ctrlKey: true, shiftKey: true }), false);
    assertEqual(Ranker.keys.isUndo({ key: 'z', metaKey: true, altKey: true }), false);
    assertEqual(Ranker.keys.isUndo({ key: 'y', ctrlKey: true }), false);
  });

  /* Progress meter */

  test('Progress starts at 0 done with the full worst case remaining', function () {
    var session = Ranker.session.create(proposalList(30), 'meter-start');

    assertDeepEqual(Ranker.meter.measure(session), {
      done: 0,
      remaining: 111,
      percent: 0,
      segments: 0,
      complete: false
    });
    assertEqual(Ranker.text.meterText(34, 77, false), '34 gedaan, nog maximaal 77');
  });

  test('Maximum remaining never increases while answering', function () {
    [5, 12, 30].forEach(function (n) {
      var session = Ranker.session.create(proposalList(n), 'meter-down-' + n);
      var previous = Ranker.meter.measure(session);

      while (!previous.complete) {
        var view = Ranker.compare.current(session);

        session = Ranker.compare.answer(session, view.left.id);

        var now = Ranker.meter.measure(session);

        assertEqual(now.done, previous.done + 1);
        assertEqual(now.segments, Math.floor(now.segments), 'Whole segments only');
        assert(now.segments >= previous.segments, 'Segments went down for n = ' + n);
        assert(now.remaining <= previous.remaining, 'Remaining went up for n = ' + n);
        assert(now.percent >= previous.percent, 'Percent went down for n = ' + n);
        previous = now;
      }
    });
  });

  test('Progress bar is 100% exactly when the ranking is complete', function () {
    [2, 3, 8, 21].forEach(function (n) {
      var proposals = proposalList(n);
      var ids = proposals.map(function (proposal) {
        return proposal.id;
      });
      var session = Ranker.session.create(proposals, 'meter-full-' + n);
      // An already sorted hidden order often finishes before the worst case.
      var position = {};

      ids.forEach(function (id, index) {
        position[id] = index;
      });

      var view = Ranker.compare.current(session);

      while (!view.done) {
        var progress = Ranker.meter.measure(session);

        assert(progress.percent < 100, 'Below 100% before the end for n = ' + n);
        assert(progress.segments < Ranker.meter.SEGMENTS, 'Not every segment lit before the end');
        assert(progress.remaining >= 1, 'At least one comparison left for n = ' + n);

        session = Ranker.compare.answer(
          session,
          position[view.left.id] < position[view.right.id] ? view.left.id : view.right.id
        );
        view = Ranker.compare.current(session);
      }

      var final = Ranker.meter.measure(session);

      assertEqual(final.segments, Ranker.meter.SEGMENTS, 'All segments lit at the end');
      assertEqual(final.percent, 100);
      assertEqual(final.remaining, 0);
      assertEqual(final.complete, true);
      assert(final.done <= Ranker.ranking.comparisonLimit(n), 'Within the worst case');
    });
  });

  test('Maximum remaining goes up again only after undo', function () {
    var session = Ranker.session.create(proposalList(10), 'meter-undo');

    session = Ranker.compare.answer(session, Ranker.compare.current(session).left.id);
    session = Ranker.compare.answer(session, Ranker.compare.current(session).left.id);

    var before = Ranker.meter.measure(session);
    var after = Ranker.meter.measure(Ranker.compare.undo(session));

    assertEqual(after.done, before.done - 1);
    assertEqual(after.remaining, before.remaining + 1);
  });

  /* Final ranking */

  /**
   * Answer every pair of a session from a hidden order until it is done.
   */
  function completeSession(proposals, seed, bestFirstIds) {
    var position = {};
    var session = Ranker.session.create(proposals, seed);

    bestFirstIds.forEach(function (id, index) {
      position[id] = index;
    });

    var view = Ranker.compare.current(session);

    while (!view.done) {
      var winner = position[view.left.id] < position[view.right.id] ? view.left : view.right;

      session = Ranker.compare.answer(session, winner.id);
      view = Ranker.compare.current(session);
    }

    return session;
  }

  test('Final ranking lists every proposal best first with ranks 1 to n', function () {
    [2, 3, 12, 30].forEach(function (n) {
      var proposals = proposalList(n);
      var ids = proposals.map(function (proposal) {
        return proposal.id;
      });
      var bestFirst = Ranker.ranking.shuffle(ids, 'result-order-' + n);
      var result = Ranker.result.build(completeSession(proposals, 'result-' + n, bestFirst));

      assertEqual(result.rows.length, n);
      assertDeepEqual(
        result.rows.map(function (row) {
          return row.rank;
        }),
        ids.map(function (id, index) {
          return index + 1;
        }),
        'Ranks must be 1..n without gaps for n = ' + n
      );
      assertDeepEqual(
        result.rows.map(function (row) {
          return row.proposal.id;
        }),
        bestFirst,
        'Rank 1 must be the best proposal for n = ' + n
      );
    });
  });

  test('Final ranking keeps the full proposal for every row', function () {
    var proposals = proposalList(4);
    var ids = proposals.map(function (proposal) {
      return proposal.id;
    });
    var result = Ranker.result.build(completeSession(proposals, 'result-full', ids));

    result.rows.forEach(function (row) {
      assert(proposals.indexOf(row.proposal) !== -1, 'Expected the original proposal object');
      assert(row.proposal.name && row.proposal.description, 'Expected name and description');
    });
  });

  test('Final ranking reports the number of comparisons made', function () {
    var proposals = proposalList(10);
    var ids = proposals.map(function (proposal) {
      return proposal.id;
    });
    var session = completeSession(proposals, 'result-count', ids.slice().reverse());
    var result = Ranker.result.build(session);

    assertEqual(result.comparisons, session.answers.length);
    assert(result.comparisons <= Ranker.ranking.comparisonLimit(10), 'Within the comparison limit');
  });

  test('Final ranking is refused while comparisons remain', function () {
    var session = Ranker.session.create(proposalList(3), 'result-early');

    assertThrows(function () {
      Ranker.result.build(session);
    });
  });

  /* CSV export */

  /**
   * Import CSV text, then rank it so the names come out in `bestFirstNames`.
   */
  function rankImported(csvText, fileName, bestFirstNames) {
    var imported = Ranker.importer.importText(csvText);

    assert(imported.ok, 'Expected the test CSV to import');

    var session = Ranker.session.create(imported.data.proposals, 'export-seed', {
      columns: imported.data.columns,
      delimiter: imported.data.delimiter,
      fileName: fileName
    });
    var view = Ranker.compare.current(session);

    while (!view.done) {
      var left = bestFirstNames.indexOf(view.left.name);
      var right = bestFirstNames.indexOf(view.right.name);

      session = Ranker.compare.answer(session, left < right ? view.left.id : view.right.id);
      view = Ranker.compare.current(session);
    }

    return session;
  }

  function parseExport(exported) {
    assertEqual(exported.text.charAt(0), '\uFEFF', 'Expected a UTF-8 BOM');
    return Ranker.csv.parse(exported.text.slice(1));
  }

  test('Export keeps every original column and adds ranking and points, best first', function () {
    var session = rankImported(
      'name,description,class\nAnn,Robots,4A\nBob,Bees,4B\nCas,Clay,4C',
      'klas.csv',
      ['Cas', 'Ann', 'Bob']
    );
    var parsed = parseExport(Ranker.exporter.exportCsv(session));

    assertDeepEqual(parsed.rows, [
      ['name', 'description', 'class', 'ranking', 'points'],
      ['Cas', 'Clay', '4C', '1', '2'],
      ['Ann', 'Robots', '4A', '2', '1'],
      ['Bob', 'Bees', '4B', '3', '0']
    ]);
  });

  test('Export renames a status column to ranking and keeps the semicolon', function () {
    var session = rankImported(
      'naam;beschrijving;status\nAnn;Robots;\nBob;Bees;',
      'klas.csv',
      ['Bob', 'Ann']
    );
    var exported = Ranker.exporter.exportCsv(session);
    var parsed = parseExport(exported);

    assertEqual(parsed.delimiter, ';');
    assertDeepEqual(parsed.rows, [
      ['naam', 'beschrijving', 'ranking', 'points'],
      ['Bob', 'Bees', '1', '1'],
      ['Ann', 'Robots', '2', '0']
    ]);
  });

  test('Export overwrites existing ranking and points instead of adding new ones', function () {
    var session = rankImported(
      'name,Ranking,description,Points\nAnn,9,Robots,99\nBob,8,Bees,98',
      'klas.csv',
      ['Ann', 'Bob']
    );
    var parsed = parseExport(Ranker.exporter.exportCsv(session));

    assertDeepEqual(parsed.rows, [
      ['name', 'ranking', 'description', 'Points'],
      ['Ann', '1', 'Robots', '1'],
      ['Bob', '2', 'Bees', '0']
    ]);
  });

  test('Export uses a comma for comma input and starts with a BOM', function () {
    var session = rankImported('name,description\nAnn,Robots\nBob,Bees', 'a.csv', ['Ann', 'Bob']);
    var exported = Ranker.exporter.exportCsv(session);

    assertEqual(exported.text.indexOf('\uFEFFname,description,ranking,points\r\n'), 0);
  });

  test('Export escapes values that a spreadsheet would run as a formula', function () {
    var session = rankImported(
      'name,description,note\n=SUM(A1),+1 idea,-minus\n@cmd,Plain,ok',
      'a.csv',
      ['=SUM(A1)', '@cmd']
    );
    var parsed = parseExport(Ranker.exporter.exportCsv(session));

    assertDeepEqual(parsed.rows[1].slice(0, 3), ["'=SUM(A1)", "'+1 idea", "'-minus"]);
    assertDeepEqual(parsed.rows[2].slice(0, 3), ["'@cmd", 'Plain', 'ok']);
    assertEqual(Ranker.exporter.escapeFormula('Gewoon'), 'Gewoon');
  });

  test('Export file name is the original name plus -ranking.csv', function () {
    assertEqual(Ranker.exporter.fileName('klas 4A.csv'), 'klas 4A-ranking.csv');
    assertEqual(Ranker.exporter.fileName('data.CSV'), 'data-ranking.csv');
    assertEqual(Ranker.exporter.fileName('lijst'), 'lijst-ranking.csv');
    assertEqual(Ranker.exporter.fileName(''), 'voorstellen-ranking.csv');

    var session = rankImported('name,description\nAnn,Robots\nBob,Bees', 'klas 4A.csv', ['Ann', 'Bob']);

    assertEqual(Ranker.exporter.exportCsv(session).fileName, 'klas 4A-ranking.csv');
  });

  test('Export is refused while the ranking is not complete', function () {
    var imported = Ranker.importer.importText('name,description\nAnn,Robots\nBob,Bees');
    var session = Ranker.session.create(imported.data.proposals, 'early', {
      columns: imported.data.columns,
      delimiter: imported.data.delimiter,
      fileName: 'a.csv'
    });

    assertThrows(function () {
      Ranker.exporter.exportCsv(session);
    });
  });

  test('An exported file imports again without errors', function () {
    var names = ['Ann', 'Bob', 'Cas', 'Dirk', 'Eva'];
    var session = rankImported(
      'naam;beschrijving;klas;status\n' +
        'Ann;"Robots; with a semicolon";4A;\n' +
        'Bob;"Line one\nline two";4B;\n' +
        'Cas;"Says ""hi""";4C;\n' +
        'Dirk;Élève café;4D;\n' +
        'Eva;=1+1;4E;',
      'klas.csv',
      ['Eva', 'Cas', 'Ann', 'Dirk', 'Bob']
    );
    var reimported = Ranker.importer.importText(Ranker.exporter.exportCsv(session).text);

    assert(reimported.ok, 'Expected the export to import again');
    assertEqual(reimported.data.proposals.length, names.length);
    assertDeepEqual(
      reimported.data.proposals.map(function (proposal) {
        return proposal.name;
      }),
      ['Eva', 'Cas', 'Ann', 'Dirk', 'Bob']
    );
    assertEqual(reimported.data.proposals[4].description, 'Line one\nline two');
    assertEqual(reimported.data.proposals[2].description, 'Robots; with a semicolon');
  });

  test('Session keeps its import source through answers and undo', function () {
    var source = { columns: [], delimiter: ';', fileName: 'a.csv' };
    var session = Ranker.session.create([{ id: 'a' }, { id: 'b' }], 'seed', source);
    var answered = Ranker.session.addAnswer(session, { leftId: 'a', rightId: 'b', winnerId: 'a' });

    assertEqual(answered.source, source);
    assertEqual(Ranker.session.undoAnswer(answered).source, source);
  });

  /* Stamp animation timing */

  test('Stamp sequence gives a usable next pair within 600 ms', function () {
    var moments = Ranker.stamp.timeline(false);

    assert(moments.readyAt <= 600, 'Ready after ' + moments.readyAt + ' ms');
    assertEqual(Ranker.stamp.MAX_TOTAL, 600);
  });

  test('Stamp sequence runs in order: land, leave, swap, ready', function () {
    var moments = Ranker.stamp.timeline(false);

    assert(moments.landAt > 0, 'The stamp should take time to come down');
    assert(moments.landAt < moments.leaveAt, 'The stamp must land before the dossiers leave');
    assert(moments.leaveAt < moments.swapAt, 'The dossiers must leave before the swap');
    assert(moments.swapAt < moments.readyAt, 'The next pair must slide in after the swap');
  });

  test('Reduced motion swaps the pair instantly', function () {
    assertDeepEqual(
      Ranker.stamp.timeline(true),
      { landAt: 0, leaveAt: 0, swapAt: 0, readyAt: 0 }
    );
  });

  /* Keyboard shortcuts */

  test('Left and right arrow choose the left and right proposal', function () {
    assertEqual(Ranker.keys.sideForKey({ key: 'ArrowLeft' }), 'left');
    assertEqual(Ranker.keys.sideForKey({ key: 'ArrowRight' }), 'right');
  });

  test('Other keys and arrows with a modifier choose nothing', function () {
    ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'a', 'Tab'].forEach(function (key) {
      assertEqual(Ranker.keys.sideForKey({ key: key }), null, key);
    });

    ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'].forEach(function (modifier) {
      var event = { key: 'ArrowLeft' };

      event[modifier] = true;
      assertEqual(Ranker.keys.sideForKey(event), null, modifier);
    });

    assertEqual(Ranker.keys.sideForKey(null), null);
  });

  test('Holding a key down counts as one choice until it is released', function () {
    var tracker = Ranker.keys.createPressTracker();

    assertEqual(tracker.press('ArrowLeft'), true);
    assertEqual(tracker.press('ArrowLeft'), false);
    assertEqual(tracker.press('ArrowLeft'), false);

    tracker.release('ArrowLeft');
    assertEqual(tracker.press('ArrowLeft'), true);
  });

  test('Each arrow key is tracked on its own, and reset releases all', function () {
    var tracker = Ranker.keys.createPressTracker();

    assertEqual(tracker.press('ArrowLeft'), true);
    assertEqual(tracker.press('ArrowRight'), true);
    assertEqual(tracker.press('ArrowRight'), false);

    tracker.reset();
    assertEqual(tracker.press('ArrowLeft'), true);
    assertEqual(tracker.press('ArrowRight'), true);
  });

  /* Preferences */

  function fakeStorage() {
    var data = {};

    return {
      getItem: function (key) {
        return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
      },
      setItem: function (key, value) {
        data[key] = String(value);
      },
      removeItem: function (key) {
        delete data[key];
      }
    };
  }

  var brokenStorage = {
    getItem: function () {
      throw new Error('Storage is blocked');
    },
    setItem: function () {
      throw new Error('Storage is full');
    },
    removeItem: function () {
      throw new Error('Storage is blocked');
    }
  };

  test('Sound is on until the user mutes it', function () {
    assertEqual(Ranker.preferences.loadSoundMuted(fakeStorage()), false);
  });

  test('Muting the sound is remembered', function () {
    var storage = fakeStorage();

    assertEqual(Ranker.preferences.saveSoundMuted(storage, true), true);
    assertEqual(Ranker.preferences.loadSoundMuted(storage), true);

    Ranker.preferences.saveSoundMuted(storage, false);
    assertEqual(Ranker.preferences.loadSoundMuted(storage), false);
  });

  test('Sound preference works without usable storage', function () {
    assertEqual(Ranker.preferences.loadSoundMuted(null), false);
    assertEqual(Ranker.preferences.loadSoundMuted(brokenStorage), false);
    assertEqual(Ranker.preferences.saveSoundMuted(null, true), false);
    assertEqual(Ranker.preferences.saveSoundMuted(brokenStorage, true), false);
  });

  /* Saved progress */

  function startedSession(count, answersToGive) {
    var imported = Ranker.importer.importText(
      'naam;beschrijving\n' + proposalList(count).map(function (proposal) {
        return proposal.name + ';' + proposal.description;
      }).join('\n')
    );
    var session = Ranker.session.create(imported.data.proposals, 'progress-seed', {
      columns: imported.data.columns,
      delimiter: imported.data.delimiter,
      fileName: 'klas.csv'
    });

    for (var i = 0; i < answersToGive; i += 1) {
      var view = Ranker.compare.current(session);

      session = Ranker.compare.answer(session, view.left.id);
    }

    return session;
  }

  test('Saved progress loads back to the same session and next pair', function () {
    var storage = fakeStorage();
    var session = startedSession(8, 5);

    assertEqual(Ranker.progress.save(storage, session), true);

    var loaded = Ranker.progress.load(storage);

    assertEqual(loaded.status, 'ok');
    assertEqual(loaded.session.seed, session.seed);
    assertDeepEqual(loaded.session.proposals, session.proposals);
    assertDeepEqual(loaded.session.answers, session.answers);
    assertDeepEqual(loaded.session.source, session.source);

    var before = Ranker.compare.current(session);
    var after = Ranker.compare.current(loaded.session);

    assertEqual(after.left.id, before.left.id);
    assertEqual(after.right.id, before.right.id);
  });

  test('Saving after every choice keeps the latest answers', function () {
    var storage = fakeStorage();
    var session = startedSession(6, 0);

    Ranker.progress.save(storage, session);

    for (var i = 0; i < 3; i += 1) {
      session = Ranker.compare.answer(session, Ranker.compare.current(session).right.id);
      Ranker.progress.save(storage, session);
      assertEqual(Ranker.progress.load(storage).session.answers.length, i + 1);
    }
  });

  test('Loading with nothing saved reports none', function () {
    assertDeepEqual(Ranker.progress.load(fakeStorage()), { status: 'none' });
  });

  test('Unusable saved data is reported as corrupt', function () {
    var good = JSON.parse(JSON.stringify({
      version: Ranker.progress.VERSION,
      seed: 's',
      proposals: [
        { id: 'p1', name: 'A', description: 'a' },
        { id: 'p2', name: 'B', description: 'b' }
      ],
      answers: [],
      source: null
    }));
    var broken = [
      'not json {',
      'null',
      JSON.stringify(Object.assign({}, good, { version: 99 })),
      JSON.stringify(Object.assign({}, good, { seed: 7 })),
      JSON.stringify(Object.assign({}, good, { proposals: [good.proposals[0]] })),
      JSON.stringify(Object.assign({}, good, { proposals: [good.proposals[0], good.proposals[0]] })),
      JSON.stringify(Object.assign({}, good, { answers: [{ leftId: 'p1', rightId: 'p9', winnerId: 'p1' }] })),
      JSON.stringify(Object.assign({}, good, { answers: [{ leftId: 'p1', rightId: 'p2', winnerId: 'p3' }] })),
      JSON.stringify(Object.assign({}, good, { source: { columns: 'x' } }))
    ];

    broken.forEach(function (raw, index) {
      var storage = fakeStorage();

      storage.setItem(Ranker.progress.SESSION_KEY, raw);
      assertEqual(Ranker.progress.load(storage).status, 'corrupt', 'Case ' + index);
    });

    var storage = fakeStorage();

    storage.setItem(Ranker.progress.SESSION_KEY, JSON.stringify(good));
    assertEqual(Ranker.progress.load(storage).status, 'ok', 'The valid case must load');
  });

  test('Progress works without usable storage and says so', function () {
    var session = startedSession(4, 1);

    assertEqual(Ranker.progress.isAvailable(null), false);
    assertEqual(Ranker.progress.isAvailable(brokenStorage), false);
    assertEqual(Ranker.progress.isAvailable(fakeStorage()), true);
    assertEqual(Ranker.progress.save(null, session), false);
    assertEqual(Ranker.progress.save(brokenStorage, session), false);
    assertDeepEqual(Ranker.progress.load(null), { status: 'unavailable' });
    assertDeepEqual(Ranker.progress.load(brokenStorage), { status: 'unavailable' });
    assertEqual(Ranker.progress.clear(brokenStorage), false);
  });

  test('Clearing removes the saved student data but keeps the sound setting', function () {
    var storage = fakeStorage();

    Ranker.progress.save(storage, startedSession(4, 2));
    Ranker.preferences.saveSoundMuted(storage, true);

    assertEqual(Ranker.progress.clear(storage), true);
    assertDeepEqual(Ranker.progress.load(storage), { status: 'none' });
    assertEqual(storage.getItem(Ranker.progress.SESSION_KEY), null);
    assertEqual(Ranker.preferences.loadSoundMuted(storage), true);
  });

  test('A finished ranking can be saved and loaded as finished', function () {
    var storage = fakeStorage();
    var session = startedSession(3, 0);

    while (!Ranker.compare.current(session).done) {
      session = Ranker.compare.answer(session, Ranker.compare.current(session).left.id);
    }

    Ranker.progress.save(storage, session);
    assertEqual(Ranker.compare.current(Ranker.progress.load(storage).session).done, true);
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
