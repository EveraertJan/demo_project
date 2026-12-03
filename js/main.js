/**
 * Entry point for the app.
 * Classic script, loaded after the core scripts; only this file touches the DOM.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker;
  var state = null;
  var currentView = null;
  var dragDepth = 0;
  var busy = false;        // true while a stamp animation runs
  var savedSession = null; // saved progress waiting for "resume" or "restart"
  var soundMuted = false;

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

    if (!summary || !title || !count || !limit) {
      return;
    }

    count.textContent = Ranker.text.summaryCount(data.proposals.length);
    limit.textContent = Ranker.text.summaryLimit(
      Ranker.ranking.comparisonLimit(data.proposals.length)
    );
    summary.hidden = false;

    // Move the keyboard focus to the new summary, so it is announced.
    title.focus();
  }

  function handleCsvText(csvText, fileName) {
    var result = Ranker.importer.importText(csvText);

    if (!result.ok) {
      showError(errorMessage(result.error));
      return;
    }

    // Keep what the export needs: the original columns, delimiter and name.
    state = Ranker.session.create(result.data.proposals, createSeed(), {
      columns: result.data.columns,
      delimiter: result.data.delimiter,
      fileName: fileName || ''
    });
    clearError();
    renderSummary(result.data);
  }

  function importFile(file) {
    // A new file replaces the current ranking: confirm before losing work.
    if (!confirmDiscard()) {
      return;
    }

    discardProgress();
    clearError();

    if (!file || typeof file.text !== 'function') {
      showError(Ranker.text.errorUnreadable);
      return;
    }

    file.text().then(function (text) {
      handleCsvText(text, file.name);
    }, function () {
      showError(Ranker.text.errorUnreadable);
    });
  }

  function dossierNode(side) {
    return document.querySelector('[data-dossier="' + side + '"]');
  }

  function focusLeftDossier() {
    var dossier = dossierNode('left');

    if (dossier) {
      dossier.focus();
    }
  }

  function fillDossier(side, proposal) {
    var dossier = dossierNode(side);

    if (!dossier) {
      return;
    }

    var name = dossier.querySelector('[data-dossier-name]');
    var description = dossier.querySelector('[data-dossier-description]');

    // Imported CSV data is text, never markup.
    if (name) {
      name.textContent = proposal.name;
    }

    if (description) {
      description.textContent = proposal.description;
      description.scrollTop = 0;
    }
  }

  /**
   * One row of the final ranking. Imported text is set with textContent.
   */
  function rankingRow(row) {
    var item = document.createElement('li');
    var rank = document.createElement('span');
    var body = document.createElement('div');
    var name = document.createElement('h3');
    var details = document.createElement('details');
    var summary = document.createElement('summary');
    var description = document.createElement('p');

    item.className = 'ranking__item';
    rank.className = 'ranking__rank';
    body.className = 'ranking__body';
    name.className = 'ranking__name';
    details.className = 'ranking__details';
    description.className = 'ranking__description';

    rank.textContent = String(row.rank);
    rank.setAttribute('aria-label', Ranker.text.rankLabel(row.rank));
    name.textContent = row.proposal.name;
    summary.textContent = Ranker.text.showDescription;
    description.textContent = row.proposal.description;

    details.appendChild(summary);
    details.appendChild(description);
    body.appendChild(name);
    body.appendChild(details);
    item.appendChild(rank);
    item.appendChild(body);

    return item;
  }

  /**
   * Replace the compare sheet with the final ranking.
   */
  function showResult() {
    var compareSection = document.querySelector('[data-compare]');
    var resultSection = document.querySelector('[data-result]');
    var title = document.querySelector('[data-result-title]');
    var summary = document.querySelector('[data-result-summary]');
    var list = document.querySelector('[data-ranking]');

    if (!resultSection || !list) {
      return;
    }

    var result = Ranker.result.build(state);

    if (summary) {
      summary.textContent = Ranker.text.resultSummary(result.rows.length, result.comparisons);
    }

    list.textContent = '';
    result.rows.forEach(function (row) {
      list.appendChild(rankingRow(row));
    });

    var importSection = document.querySelector('[data-import]');

    if (importSection) {
      importSection.hidden = true;
    }

    if (compareSection) {
      compareSection.hidden = true;
    }

    resultSection.hidden = false;
    updateUndoButtons();
    renderMeter();

    // Move focus to the heading, so keyboard and screen reader users land
    // on the result.
    if (title) {
      title.focus();
    }
  }

  function renderCompare() {
    if (!state) {
      return;
    }

    currentView = Ranker.compare.current(state);

    if (currentView.done) {
      showResult();
      return;
    }

    fillDossier('left', currentView.left);
    fillDossier('right', currentView.right);
    updateUndoButtons();
    renderMeter();
  }

  function startComparison() {
    var importSection = document.querySelector('[data-import]');
    var compareSection = document.querySelector('[data-compare]');

    if (!state || !importSection || !compareSection) {
      return;
    }

    importSection.hidden = true;
    compareSection.hidden = false;
    persist();
    renderCompare();
    focusLeftDossier();
  }

  function prefersReducedMotion() {
    return Boolean(
      global.matchMedia &&
      global.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function safeStorage() {
    try {
      return global.localStorage;
    } catch (error) {
      return null;
    }
  }

  function setBusy(value) {
    var pairs = document.querySelector('[data-pairs]');

    busy = value;

    if (pairs) {
      pairs.setAttribute('aria-busy', value ? 'true' : 'false');
    }
  }

  function announce(message) {
    var status = document.querySelector('[data-compare-status]');

    if (status) {
      status.textContent = message;
    }
  }

  /**
   * Run the stamp sequence on the winner's dossier, then show the next
   * pair. The answer is already in the session; this is only the show.
   */
  function playStampSequence(winnerSide, point) {
    var pairs = document.querySelector('[data-pairs]');
    var winner = dossierNode(winnerSide);
    var moments = Ranker.stamp.timeline(prefersReducedMotion());

    function finish() {
      if (pairs) {
        pairs.classList.remove('compare__pairs--entering');
      }

      setBusy(false);
    }

    function swap() {
      if (winner) {
        winner.classList.remove('dossier--stamped');
      }

      if (pairs) {
        pairs.classList.remove('compare__pairs--leaving');
      }

      renderCompare();

      if (moments.readyAt === moments.swapAt || !pairs || currentView.done) {
        finish();
        return;
      }

      pairs.classList.add('compare__pairs--entering');
      global.setTimeout(finish, moments.readyAt - moments.swapAt);
    }

    if (!soundMuted) {
      Ranker.sound.play(moments.landAt);
    }

    if (moments.readyAt === 0) {
      swap();
      return;
    }

    if (winner) {
      winner.style.setProperty('--stamp-x', point ? point.x + 'px' : '50%');
      winner.style.setProperty('--stamp-y', point ? point.y + 'px' : '45%');
      winner.classList.add('dossier--stamped');
    }

    global.setTimeout(function () {
      if (pairs) {
        pairs.classList.add('compare__pairs--leaving');
      }
    }, moments.leaveAt);

    global.setTimeout(swap, moments.swapAt);
  }

  /**
   * Stamp one side as better. `point` is where the stamp lands, in pixels
   * inside the dossier (the click spot, or the stamp field for keys).
   */
  function stamp(side, point) {
    if (busy || !currentView || currentView.done) {
      return;
    }

    if (side !== 'left' && side !== 'right') {
      return;
    }

    var winner = side === 'left' ? currentView.left : currentView.right;

    setBusy(true);
    state = Ranker.compare.answer(state, winner.id);
    persist();
    announce(Ranker.text.stampedStatus(winner.name));
    playStampSequence(side, point);
  }

  /**
   * Snap to the 4px pixel grid, so the imprint lines up with the pixel art.
   */
  function snap(value) {
    return Math.round(value / 4) * 4;
  }

  /**
   * The click position inside the dossier: the imprint lands exactly there.
   */
  function pointInDossier(dossier, clientX, clientY) {
    var rect = dossier.getBoundingClientRect();

    return {
      x: snap(clientX - rect.left),
      y: snap(clientY - rect.top)
    };
  }

  /**
   * The middle of the dossier's stamp field, where keyboard stamps land.
   */
  function stampFieldCentre(dossier) {
    var field = dossier.querySelector('[data-stamp-field]');

    if (!field) {
      return null;
    }

    var rect = dossier.getBoundingClientRect();
    var fieldRect = field.getBoundingClientRect();

    return {
      x: snap(fieldRect.left - rect.left + fieldRect.width / 2),
      y: snap(fieldRect.top - rect.top + fieldRect.height / 2)
    };
  }

  /**
   * True when the user is selecting text in this dossier; then a click
   * ends the selection instead of stamping.
   */
  function isSelectingText(dossier) {
    var selection = global.getSelection && global.getSelection();

    return Boolean(
      selection &&
      !selection.isCollapsed &&
      dossier.contains(selection.anchorNode)
    );
  }

  function initCompare() {
    ['left', 'right'].forEach(function (side) {
      var dossier = dossierNode(side);

      if (!dossier) {
        return;
      }

      // The mouse is the stamp: a click stamps where the pointer is.
      dossier.addEventListener('click', function (event) {
        // A double click must not count twice.
        if (event.detail > 1 || isSelectingText(dossier)) {
          return;
        }

        stamp(side, pointInDossier(dossier, event.clientX, event.clientY));
      });

      // Keyboard: Enter or Space on a focused dossier stamps its stamp
      // field, with the same animation.
      dossier.addEventListener('keydown', function (event) {
        if (event.target !== dossier || event.repeat) {
          return;
        }

        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          stamp(side, stampFieldCentre(dossier));
        }
      });
    });
  }

  /**
   * Offer the CSV as a download. Works from file:// too, because the file
   * is made in the browser; nothing is sent anywhere.
   */
  function downloadExport() {
    var exported;

    try {
      exported = Ranker.exporter.exportCsv(state);
    } catch (error) {
      // Only possible before the ranking is complete; the button is not
      // shown then.
      return;
    }

    var blob = new Blob([exported.text], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');

    link.href = url;
    link.download = exported.fileName;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    global.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 0);

    var status = document.querySelector('[data-export-status]');

    if (status) {
      status.textContent = Ranker.text.exportDone(exported.fileName);
    }
  }

  function initExport() {
    var button = document.querySelector('[data-export]');

    if (button) {
      button.addEventListener('click', downloadExport);
    }
  }

  /* Progress meter */

  function renderMeter() {
    var meter = document.querySelector('[data-meter]');
    var text = document.querySelector('[data-meter-text]');
    var bar = document.querySelector('[data-meter-bar]');
    var fill = document.querySelector('[data-meter-fill]');

    if (!meter) {
      return;
    }

    if (!state) {
      meter.hidden = true;
      return;
    }

    var progress = Ranker.meter.measure(state);
    var label = Ranker.text.meterText(progress.done, progress.remaining, progress.complete);

    if (text) {
      text.textContent = label;
    }

    if (bar) {
      bar.setAttribute('aria-valuenow', String(progress.percent));
      bar.setAttribute('aria-valuetext', label);
    }

    // Whole segments only; the CSS turns the count into an exact width.
    if (fill) {
      fill.style.setProperty('--lit', String(progress.segments));
    }

    meter.hidden = false;
  }

  /* Undo */

  function updateUndoButtons() {
    var canUndo = Boolean(state && state.answers.length > 0);

    Array.prototype.forEach.call(document.querySelectorAll('[data-undo]'), function (button) {
      // aria-disabled keeps the button focusable when it has nothing to do.
      button.setAttribute('aria-disabled', canUndo ? 'false' : 'true');
    });
  }

  /**
   * Remove the last answer and show its pair again, in the same left/right
   * positions. Works from the compare sheet and from the final ranking.
   */
  function undo() {
    if (busy || !state) {
      return;
    }

    if (state.answers.length === 0) {
      announce(Ranker.text.nothingToUndo);
      return;
    }

    var compareSection = document.querySelector('[data-compare]');
    var resultSection = document.querySelector('[data-result]');
    var fromResult = Boolean(resultSection && !resultSection.hidden);

    state = Ranker.compare.undo(state);
    persist();

    if (fromResult) {
      resultSection.hidden = true;

      if (compareSection) {
        compareSection.hidden = false;
      }
    }

    renderCompare();
    announce(Ranker.text.undoneStatus);

    // The result's undo button is now hidden: keep focus on the compare one.
    if (fromResult) {
      var compareUndo = compareSection && compareSection.querySelector('[data-undo]');

      if (compareUndo) {
        compareUndo.focus();
      }
    }
  }

  function initUndo() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-undo]'), function (button) {
      button.addEventListener('click', undo);
    });

    updateUndoButtons();
  }

  /* Keyboard shortcuts */

  /**
   * True when the key belongs to a text field or similar control, which
   * needs the arrow keys itself.
   */
  function isTypingTarget(target) {
    if (!target || !target.tagName) {
      return false;
    }

    var tag = target.tagName.toLowerCase();

    return tag === 'input' || tag === 'textarea' || tag === 'select' ||
      Boolean(target.isContentEditable);
  }

  /**
   * Left and right arrow stamp the left and right proposal, with the same
   * animation as a click. Holding a key down counts once.
   */
  function initKeyboard() {
    var tracker = Ranker.keys.createPressTracker();
    var compareSection = document.querySelector('[data-compare]');

    var resultSection = document.querySelector('[data-result]');

    global.addEventListener('keydown', function (event) {
      if (Ranker.keys.isUndo(event) && !isTypingTarget(event.target)) {
        var ranking = (compareSection && !compareSection.hidden) ||
          (resultSection && !resultSection.hidden);

        if (ranking) {
          event.preventDefault();

          if (!event.repeat) {
            undo();
          }
        }

        return;
      }

      var side = Ranker.keys.sideForKey(event);

      if (!side || !compareSection || compareSection.hidden || isTypingTarget(event.target)) {
        return;
      }

      // The arrows belong to the stamp here; do not scroll sideways.
      event.preventDefault();

      if (event.repeat || !tracker.press(event.key)) {
        return;
      }

      var dossier = dossierNode(side);

      stamp(side, dossier ? stampFieldCentre(dossier) : null);
    });

    global.addEventListener('keyup', function (event) {
      tracker.release(event.key);
    });

    // A key released while the window had no focus never sends keyup.
    global.addEventListener('blur', function () {
      tracker.reset();
    });
  }

  /* Saved progress */

  function showStorageWarning(message) {
    var warning = document.querySelector('[data-storage-warning]');

    if (warning) {
      warning.textContent = message;
      warning.hidden = false;
    }
  }

  function hideStorageWarning() {
    var warning = document.querySelector('[data-storage-warning]');

    if (warning) {
      warning.textContent = '';
      warning.hidden = true;
    }
  }

  /**
   * Save the current session. Called at Start and after every choice.
   */
  function persist() {
    if (!state) {
      return;
    }

    if (!Ranker.progress.save(safeStorage(), state)) {
      showStorageWarning(Ranker.text.storageSaveFailed);
    }
  }

  /**
   * True when something would be lost by starting again: saved progress,
   * or a ranking in this tab with at least one choice made.
   */
  function hasProgress() {
    return savedSession !== null || Boolean(state && state.answers.length > 0);
  }

  function confirmDiscard() {
    return !hasProgress() || global.confirm(Ranker.text.confirmDiscard);
  }

  function hideResume() {
    var resume = document.querySelector('[data-resume]');

    if (resume) {
      resume.hidden = true;
    }
  }

  /**
   * Back to an empty import sheet, as if the app was just opened.
   */
  function showImportScreen() {
    var importSection = document.querySelector('[data-import]');
    var compareSection = document.querySelector('[data-compare]');
    var resultSection = document.querySelector('[data-result]');
    var summary = document.querySelector('[data-import-summary]');

    if (compareSection) {
      compareSection.hidden = true;
    }

    if (resultSection) {
      resultSection.hidden = true;
    }

    if (summary) {
      summary.hidden = true;
    }

    if (importSection) {
      importSection.hidden = false;
    }

    var meter = document.querySelector('[data-meter]');

    if (meter) {
      meter.hidden = true;
    }

    clearError();
  }

  /**
   * Forget the current and the saved ranking.
   */
  function discardProgress() {
    Ranker.progress.clear(safeStorage());
    state = null;
    currentView = null;
    savedSession = null;
    hideResume();
    showImportScreen();
  }

  function resume() {
    if (!savedSession) {
      return;
    }

    state = savedSession;
    savedSession = null;
    hideResume();

    if (Ranker.compare.current(state).done) {
      showResult();
    } else {
      startComparison();
    }
  }

  function restart() {
    if (!confirmDiscard()) {
      return;
    }

    discardProgress();

    var chooseButton = document.querySelector('[data-choose-file]');

    if (chooseButton) {
      chooseButton.focus();
    }
  }

  function clearAllData() {
    if (!global.confirm(Ranker.text.confirmClear)) {
      return;
    }

    discardProgress();

    var status = document.querySelector('[data-clear-status]');

    if (status) {
      status.textContent = Ranker.text.clearDone;
    }
  }

  function showResumeOffer(session) {
    var resumePanel = document.querySelector('[data-resume]');
    var summary = document.querySelector('[data-resume-summary]');
    var title = document.querySelector('[data-resume-title]');

    if (!resumePanel || !summary) {
      return;
    }

    summary.textContent = Ranker.text.resumeSummary(
      session.source && session.source.fileName,
      session.proposals.length,
      Ranker.session.comparisonCount(session),
      Ranker.compare.current(session).done
    );
    resumePanel.hidden = false;

    if (title) {
      title.focus();
    }
  }

  /**
   * On opening the app: offer saved progress, or warn when progress
   * cannot be saved.
   */
  function initProgress() {
    var storage = safeStorage();
    var loaded = Ranker.progress.load(storage);
    var continueButton = document.querySelector('[data-resume-continue]');
    var restartButton = document.querySelector('[data-resume-restart]');
    var clearButton = document.querySelector('[data-clear-data]');

    if (continueButton) {
      continueButton.addEventListener('click', resume);
    }

    if (restartButton) {
      restartButton.addEventListener('click', restart);
    }

    if (clearButton) {
      clearButton.addEventListener('click', clearAllData);
    }

    hideStorageWarning();

    if (loaded.status === 'ok') {
      savedSession = loaded.session;
      showResumeOffer(savedSession);
    } else if (loaded.status === 'corrupt') {
      Ranker.progress.clear(storage);
      showStorageWarning(Ranker.text.storageCorrupt);
    }

    if (loaded.status === 'unavailable' || !Ranker.progress.isAvailable(storage)) {
      showStorageWarning(Ranker.text.storageUnavailable);
    }
  }

  function renderSoundToggle() {
    var toggle = document.querySelector('[data-sound-toggle]');
    var label = document.querySelector('[data-sound-state]');

    if (toggle) {
      toggle.setAttribute('aria-pressed', soundMuted ? 'false' : 'true');
    }

    if (label) {
      label.textContent = soundMuted ? Ranker.text.soundOff : Ranker.text.soundOn;
    }
  }

  function initSound() {
    var toggle = document.querySelector('[data-sound-toggle]');

    soundMuted = Ranker.preferences.loadSoundMuted(safeStorage());
    renderSoundToggle();

    if (!toggle) {
      return;
    }

    toggle.addEventListener('click', function () {
      soundMuted = !soundMuted;
      Ranker.preferences.saveSoundMuted(safeStorage(), soundMuted);
      renderSoundToggle();
    });
  }

  function initImport() {
    var chooseButton = document.querySelector('[data-choose-file]');
    var fileInput = document.querySelector('[data-file-input]');
    var importSection = document.querySelector('[data-import]');
    var draggingNote = document.querySelector('[data-dragging]');
    var startButton = document.querySelector('[data-start]');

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

    if (startButton) {
      startButton.addEventListener('click', startComparison);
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
  initCompare();
  initSound();
  initExport();
  initProgress();
  initKeyboard();
  initUndo();
})(window);
