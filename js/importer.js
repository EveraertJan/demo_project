/**
 * Turn parsed CSV rows into proposals with internal IDs.
 * Pure logic: this file must not touch the DOM.
 *
 * The CSV parser only knows about rows and fields. This module decides
 * which columns are required, accepts header aliases and validates every
 * row, so a failed import never yields a partial list of proposals.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  var REQUIRED_KEYS = ['name', 'description'];

  function normalise(value) {
    return String(value == null ? '' : value).trim().toLowerCase();
  }

  function isBlank(value) {
    return normalise(value) === '';
  }

  function failure(code, details) {
    var error = { code: code };

    if (details) {
      Object.keys(details).forEach(function (key) {
        error[key] = details[key];
      });
    }

    return { ok: false, error: error };
  }

  function headerKey(header, rankingHeaderExists) {
    var value = normalise(header);

    if (value === 'name' || value === 'naam') {
      return 'name';
    }

    if (value === 'description' || value === 'beschrijving') {
      return 'description';
    }

    if (value === 'ranking' || (value === 'status' && !rankingHeaderExists)) {
      return 'ranking';
    }

    return null;
  }

  function findColumn(columns, key) {
    for (var i = 0; i < columns.length; i += 1) {
      if (columns[i].key === key) {
        return i;
      }
    }

    return -1;
  }

  /**
   * Read CSV text and return either
   *   { ok: true, data: { delimiter, columns, proposals } }
   * or
   *   { ok: false, error: { code, ...details } }.
   *
   * Row numbers in errors count CSV records, with the header as row 1.
   */
  function importText(text) {
    var source = String(text == null ? '' : text).replace(/^\uFEFF/, '');

    if (source.trim() === '') {
      return failure('emptyFile');
    }

    var parsed;

    try {
      parsed = Ranker.csv.parse(source);
    } catch (error) {
      return failure('parseError');
    }

    var headers = parsed.rows[0];
    var rankingHeaderExists = headers.some(function (header) {
      return normalise(header) === 'ranking';
    });
    var columns = [];
    var usedKeys = {};

    headers.forEach(function (header) {
      var key = headerKey(header, rankingHeaderExists);

      // Only the first column with a known role counts; a second one stays
      // an extra column so no data is lost.
      if (key && usedKeys[key]) {
        key = null;
      }

      if (key) {
        usedKeys[key] = true;
      }

      columns.push({ header: String(header), key: key });
    });

    var missing = REQUIRED_KEYS.filter(function (key) {
      return !usedKeys[key];
    });

    if (missing.length > 0) {
      return failure('missingColumns', { columns: missing });
    }

    var nameIndex = findColumn(columns, 'name');
    var descriptionIndex = findColumn(columns, 'description');
    var proposals = [];

    for (var rowIndex = 1; rowIndex < parsed.rows.length; rowIndex += 1) {
      var row = parsed.rows[rowIndex];
      var recordNumber = rowIndex + 1;

      if (row.every(isBlank)) {
        continue;
      }

      if (row.length > columns.length) {
        var extraValues = row.slice(columns.length);

        if (!extraValues.every(isBlank)) {
          return failure('tooManyColumns', { row: recordNumber });
        }
      }

      var cells = columns.map(function (column, columnIndex) {
        return row[columnIndex] == null ? '' : String(row[columnIndex]);
      });

      if (isBlank(cells[nameIndex])) {
        return failure('emptyField', { row: recordNumber, field: 'name' });
      }

      if (isBlank(cells[descriptionIndex])) {
        return failure('emptyField', { row: recordNumber, field: 'description' });
      }

      proposals.push({
        id: 'p' + recordNumber,
        name: cells[nameIndex],
        description: cells[descriptionIndex],
        cells: cells
      });
    }

    if (proposals.length < 2) {
      return failure('tooFewProposals', { count: proposals.length });
    }

    return {
      ok: true,
      data: {
        delimiter: parsed.delimiter,
        columns: columns,
        proposals: proposals
      }
    };
  }

  Ranker.importer = {
    importText: importText
  };
})(window);
