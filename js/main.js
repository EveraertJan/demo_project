/**
 * Entry point for the app.
 * Classic script, loaded after the core scripts; only this file touches the DOM.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker;
  var state = null;
  var dragDepth = 0;

  function applyText() {
    var text = Ranker.text || {};

    if (typeof text.title === 'string') {
      document.title = text.title;
    }

    var nodes = document.querySelectorAll('[data-text]');

    Array.prototype.forEach.call(nodes, function (node) {
      var key = node.getAttribute('data-text');
      var value = text[key];

      if (typeof value === 'string') {
        node.textContent = value;
      }
    });
  }

  function setYear() {
    var nodes = document.querySelectorAll('[data-year]');
    var year = String(new Date().getFullYear());

    Array.prototype.forEach.call(nodes, function (node) {
      node.textContent = year;
    });
  }

  function createSeed() {
    return String(Date.now()) + '-' + Math.random().toString(36).slice(2, 10);
  }

  /**
   * Only react to drags that carry files, not to dragged text or links.
   */
  function hasFiles(event) {
    var types = event.dataTransfer && event.dataTransfer.types;

    if (!types) {
      return false;
    }

    for (var i = 0; i < types.length; i += 1) {
      if (types[i] === 'Files') {
        return true;
      }
    }

    return false;
  }

  function errorMessage(error) {
    var text = Ranker.text;

    switch (error.code) {
      case 'emptyFile':
        return text.errorEmptyFile;
      case 'missingColumns':
        return text.errorMissingColumns(error.columns);
      case 'emptyField':
        return text.errorEmptyField(error.row, error.field);
      case 'tooFewProposals':
        return text.errorTooFewProposals(error.count);
      case 'tooManyColumns':
        return text.errorTooManyColumns(error.row);
      case 'parseError':
        return text.errorParse;
      default:
        return text.errorUnknown;
    }
  }

  function clearError() {
    var errorNode = document.querySelector('[data-import-error]');

    if (!errorNode) {
      return;
    }

    errorNode.textContent = '';
    errorNode.hidden = true;
  }

  function showError(message) {
    var errorNode = document.querySelector('[data-import-error]');

    if (!errorNode) {
      return;
    }

    errorNode.textContent = message;
    errorNode.hidden = false;
  }

  function renderSummary(data) {
    var summary = document.querySelector('[data-import-summary]');
    var title = document.querySelector('[data-summary-title]');
    var count = document.querySelector('[data-summary-count]');
    var limit = document.querySelector('[data-summary-limit]');
    var startNote = document.querySelector('[data-start-note]');

    if (!summary || !title || !count || !limit) {
      return;
    }

    count.textContent = Ranker.text.summaryCount(data.proposals.length);
    limit.textContent = Ranker.text.summaryLimit(
      Ranker.ranking.comparisonLimit(data.proposals.length)
    );
    summary.hidden = false;

    if (startNote) {
      startNote.hidden = true;
    }

    // Move the keyboard focus to the new summary, so it is announced.
    title.focus();
  }

  function handleCsvText(csvText) {
    var result = Ranker.importer.importText(csvText);

    if (!result.ok) {
      showError(errorMessage(result.error));
      return;
    }

    state = Ranker.session.create(result.data.proposals, createSeed());
    clearError();
    renderSummary(result.data);
  }

  function importFile(file) {
    clearError();

    if (!file || typeof file.text !== 'function') {
      showError(Ranker.text.errorUnreadable);
      return;
    }

    file.text().then(handleCsvText, function () {
      showError(Ranker.text.errorUnreadable);
    });
  }

  function initImport() {
    var chooseButton = document.querySelector('[data-choose-file]');
    var fileInput = document.querySelector('[data-file-input]');
    var importSection = document.querySelector('[data-import]');
    var draggingNote = document.querySelector('[data-dragging]');
    var startButton = document.querySelector('[data-start]');
    var startNote = document.querySelector('[data-start-note]');

    if (!chooseButton || !fileInput || !importSection || !draggingNote) {
      return;
    }

    function setDragging(active) {
      importSection.classList.toggle('import--dragging', active);
      draggingNote.hidden = !active;
    }

    chooseButton.addEventListener('click', function () {
      fileInput.click();
    });

    fileInput.addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];

      // Reset, so choosing the same file again still fires a change event.
      event.target.value = '';

      if (file) {
        importFile(file);
      }
    });

    if (startButton && startNote) {
      startButton.addEventListener('click', function () {
        startNote.hidden = false;
      });
    }

    window.addEventListener('dragenter', function (event) {
      if (!hasFiles(event)) {
        return;
      }

      event.preventDefault();
      dragDepth += 1;
      setDragging(true);
    });

    window.addEventListener('dragover', function (event) {
      if (!hasFiles(event)) {
        return;
      }

      event.preventDefault();

      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'copy';
      }
    });

    window.addEventListener('dragleave', function () {
      if (dragDepth === 0) {
        return;
      }

      dragDepth -= 1;

      if (dragDepth === 0) {
        setDragging(false);
      }
    });

    window.addEventListener('drop', function (event) {
      if (!hasFiles(event)) {
        return;
      }

      event.preventDefault();
      dragDepth = 0;
      setDragging(false);

      var files = event.dataTransfer && event.dataTransfer.files;

      if (files && files.length > 0) {
        importFile(files[0]);
      }
    });

    window.addEventListener('dragend', function () {
      dragDepth = 0;
      setDragging(false);
    });
  }

  applyText();
  setYear();
  initImport();
})(window);
