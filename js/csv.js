/**
 * CSV parsing and writing.
 * Pure logic: this file must not touch the DOM.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  var DEFAULT_DELIMITER = ',';

  /**
   * Guess whether the file uses commas or semicolons by counting the
   * delimiter characters in the first record, ignoring quoted fields.
   */
  function detectDelimiter(text) {
    var source = String(text == null ? '' : text);
    var commas = 0;
    var semicolons = 0;
    var inQuotes = false;

    for (var i = 0; i < source.length; i += 1) {
      var character = source.charAt(i);

      if (character === '"') {
        if (inQuotes && source.charAt(i + 1) === '"') {
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (!inQuotes && (character === '\r' || character === '\n')) {
        break;
      } else if (!inQuotes && character === ',') {
        commas += 1;
      } else if (!inQuotes && character === ';') {
        semicolons += 1;
      }
    }

    return semicolons > commas ? ';' : DEFAULT_DELIMITER;
  }

  /**
   * Parse CSV text into records. Returns the detected delimiter and an
   * array of rows, each row an array of field strings.
   *
   * Supports quoted fields with delimiters, doubled quotes and line breaks,
   * plus UTF-8 BOM and CRLF or LF line endings.
   */
  function parse(text) {
    var source = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    var delimiter = detectDelimiter(source);
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;
    var index = 0;

    while (index < source.length) {
      var character = source.charAt(index);

      if (inQuotes) {
        if (character === '"') {
          if (source.charAt(index + 1) === '"') {
            field += '"';
            index += 2;
          } else {
            inQuotes = false;
            index += 1;
          }
        } else {
          field += character;
          index += 1;
        }
        continue;
      }

      if (character === '"') {
        inQuotes = true;
        index += 1;
      } else if (character === delimiter) {
        row.push(field);
        field = '';
        index += 1;
      } else if (character === '\r' || character === '\n') {
        if (character === '\r' && source.charAt(index + 1) === '\n') {
          index += 1;
        }
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        index += 1;
      } else {
        field += character;
        index += 1;
      }
    }

    if (inQuotes) {
      throw new Error('Unterminated quoted field');
    }

    // A trailing line break must not produce an extra empty record.
    if (field !== '' || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return { delimiter: delimiter, rows: rows };
  }

  function encodeField(value, delimiter) {
    var field = String(value == null ? '' : value);
    var needsQuotes =
      field.indexOf('"') !== -1 ||
      field.indexOf(delimiter) !== -1 ||
      /[\r\n]/.test(field);

    if (!needsQuotes) {
      return field;
    }

    return '"' + field.replace(/"/g, '""') + '"';
  }

  /**
   * Write rows back to CSV text. Uses CRLF line endings, as spreadsheet
   * applications expect, and a final line break.
   */
  function stringify(rows, delimiter) {
    var separator = delimiter === ';' ? ';' : DEFAULT_DELIMITER;
    var lines = rows.map(function (row) {
      return row.map(function (field) {
        return encodeField(field, separator);
      }).join(separator);
    });

    if (lines.length === 0) {
      return '';
    }

    return lines.join('\r\n') + '\r\n';
  }

  Ranker.csv = {
    detectDelimiter: detectDelimiter,
    parse: parse,
    stringify: stringify
  };
})(window);
