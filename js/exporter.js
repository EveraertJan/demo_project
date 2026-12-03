/**
 * Export the final ranking as CSV text.
 * Pure logic: this file must not touch the DOM. main.js turns the text
 * into a download.
 *
 * Rules (tracker #12):
 * - all original columns and values are kept, in their original order;
 * - the `ranking` column is filled in; a `status` column used as ranking is
 *   renamed to `ranking`; a `ranking` column is added if there is none;
 * - `points` (n - ranking) is filled in, or added at the end;
 * - existing `ranking` / `points` columns are overwritten, never duplicated;
 * - rows are sorted best first;
 * - same delimiter as the input, UTF-8 with BOM, CRLF line endings;
 * - values that a spreadsheet would run as a formula are escaped.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  var BOM = '﻿';
  var FORMULA_START = /^[=+\-@\t\r]/;

  function normalise(value) {
    return String(value == null ? '' : value).trim().toLowerCase();
  }

  /**
   * Spreadsheets run a cell that starts with =, +, - or @ as a formula.
   * A leading apostrophe makes them show it as plain text instead.
   */
  function escapeFormula(value) {
    var text = String(value == null ? '' : value);

    return FORMULA_START.test(text) ? "'" + text : text;
  }

  /**
   * `<original-name>-ranking.csv`, without the original .csv extension.
   */
  function fileName(originalName) {
    var base = String(originalName || '').replace(/\.csv$/i, '').trim();

    return (base || 'voorstellen') + '-ranking.csv';
  }

  /**
   * Decide what each output column holds: an original value, the rank or
   * the points.
   */
  function outputColumns(columns) {
    var output = columns.map(function (column, index) {
      var header = normalise(column.header);

      if (column.key === 'ranking' || header === 'ranking') {
        return { header: 'ranking', fill: 'ranking', index: index };
      }

      if (header === 'points') {
        return { header: column.header, fill: 'points', index: index };
      }

      return { header: column.header, fill: 'original', index: index };
    });

    var hasRanking = output.some(function (column) {
      return column.fill === 'ranking';
    });
    var hasPoints = output.some(function (column) {
      return column.fill === 'points';
    });

    if (!hasRanking) {
      output.push({ header: 'ranking', fill: 'ranking', index: -1 });
    }

    if (!hasPoints) {
      output.push({ header: 'points', fill: 'points', index: -1 });
    }

    return output;
  }

  /**
   * Build the export for a completed session. Throws while the ranking is
   * not complete, so an export can only hold a full ranking.
   *
   * Returns { fileName, text }.
   */
  function exportCsv(session) {
    var result = Ranker.result.build(session);
    var source = session.source || {};
    var columns = Array.isArray(source.columns) && source.columns.length > 0
      ? source.columns
      : [
        { header: 'name', key: 'name' },
        { header: 'description', key: 'description' }
      ];
    var output = outputColumns(columns);
    var count = result.rows.length;

    var header = output.map(function (column) {
      return escapeFormula(column.header);
    });

    var rows = result.rows.map(function (row) {
      var proposal = row.proposal;
      var cells = Array.isArray(proposal.cells)
        ? proposal.cells
        : columns.map(function (column) {
          return proposal[column.key] == null ? '' : proposal[column.key];
        });

      return output.map(function (column) {
        if (column.fill === 'ranking') {
          return String(row.rank);
        }

        if (column.fill === 'points') {
          return String(count - row.rank);
        }

        return escapeFormula(cells[column.index]);
      });
    });

    return {
      fileName: fileName(source.fileName),
      text: BOM + Ranker.csv.stringify([header].concat(rows), source.delimiter)
    };
  }

  Ranker.exporter = {
    escapeFormula: escapeFormula,
    fileName: fileName,
    exportCsv: exportCsv
  };
})(window);
