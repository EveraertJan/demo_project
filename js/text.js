/**
 * All UI text in one place, in Dutch.
 * Change wording here; the rest of the code looks it up by key.
 */
(function (global) {
  'use strict';

  var Ranker = global.Ranker = global.Ranker || {};

  Ranker.text = {
    skipLink: 'Naar de inhoud',
    title: 'VoorstelRanker',

    importTitle: 'Voorstellen importeren',
    importBody: 'Kies een CSV-bestand of sleep het ergens in dit venster. Nodig zijn de kolommen naam en beschrijving; name en description mogen ook. Een ranking- of statuskolom mag leeg blijven.',
    chooseFile: 'Kies een CSV-bestand',
    dropHint: 'Of sleep het bestand hierheen.',
    dragging: 'Laat het bestand los om te importeren.',

    summaryTitle: 'Klaar om te beginnen',
    summaryCount: function (count) {
      return count + ' voorstellen geïmporteerd.';
    },
    summaryLimit: function (count) {
      return 'Maximaal ' + count + (count === 1 ? ' vergelijking.' : ' vergelijkingen.');
    },
    startButton: 'Start',

    compareTitle: 'Welk voorstel is beter?',
    compareHint: 'Klik op het betere voorstel om het te stempelen. Er is geen gelijkspel en je kunt niet overslaan.',
    stampHelp: 'Druk op Enter of spatie om dit voorstel als beter te stempelen. Pijltje links of rechts stempelt het linker of rechter voorstel.',
    shortcutsLabel: 'Toetsen:',
    shortcutLeft: 'linker voorstel',
    shortcutRight: 'rechter voorstel',
    shortcutUndo: 'ongedaan maken',
    undoButton: 'Ongedaan maken',
    meterText: function (done, remaining, complete) {
      if (complete) {
        return done + ' gedaan, klaar';
      }

      return done + ' gedaan, nog maximaal ' + remaining;
    },
    undoneStatus: 'Laatste stempel ongedaan gemaakt.',
    nothingToUndo: 'Er is nog niets om ongedaan te maken.',
    stampImprint: 'BETER',
    stampField: 'Stempelvak',
    stampedStatus: function (name) {
      return name + ' gestempeld als beter. Volgend paar.';
    },
    soundLabel: 'Stempelgeluid',
    soundOn: 'aan',
    soundOff: 'uit',
    resultTitle: 'Eindrangschikking',
    resultSummary: function (proposals, comparisons) {
      return proposals + ' voorstellen gerangschikt in ' + comparisons +
        (comparisons === 1 ? ' vergelijking.' : ' vergelijkingen.');
    },
    resultHint: 'Plaats 1 is het beste voorstel. Open een beschrijving om ze na te lezen.',
    rankLabel: function (rank) {
      return 'Plaats ' + rank;
    },
    showDescription: 'Beschrijving',
    exportButton: 'Download CSV',
    exportDone: function (fileName) {
      return fileName + ' is gedownload.';
    },

    errorEmptyFile: 'Het bestand is leeg.',
    errorMissingColumns: function (columns) {
      var labels = columns.map(function (column) {
        return column === 'name' ? 'naam' : 'beschrijving';
      });
      var list = labels.length === 1
        ? labels[0]
        : labels.slice(0, -1).join(', ') + ' en ' + labels[labels.length - 1];

      return 'Het bestand mist ' +
        (labels.length === 1 ? 'de kolom ' : 'de kolommen ') +
        list + '.';
    },
    errorEmptyField: function (row, field) {
      return 'Rij ' + row + ': de ' +
        (field === 'name' ? 'naam' : 'beschrijving') +
        ' is leeg.';
    },
    errorTooFewProposals: function (count) {
      return 'Er zijn minstens 2 voorstellen nodig; dit bestand bevat er ' + count + '.';
    },
    errorTooManyColumns: function (row) {
      return 'Rij ' + row + ' heeft meer waarden dan er kolommen zijn.';
    },
    errorParse: 'Het bestand kon niet worden gelezen als CSV.',
    errorUnreadable: 'Het bestand kon niet worden geopend.',
    errorUnknown: 'Het bestand kon niet worden geïmporteerd.',

    resumeTitle: 'Verder waar je was?',
    resumeSummary: function (fileName, proposals, comparisons, done) {
      var from = fileName ? fileName + ': ' : '';

      return from + proposals + ' voorstellen, ' + comparisons +
        (comparisons === 1 ? ' vergelijking' : ' vergelijkingen') + ' gedaan.' +
        (done ? ' De rangschikking is klaar.' : '');
    },
    resumeContinue: 'Verder gaan',
    resumeRestart: 'Opnieuw beginnen',

    confirmDiscard: 'Je opgeslagen voortgang gaat verloren. Wil je echt opnieuw beginnen?',
    confirmClear: 'Alle opgeslagen gegevens van studenten worden uit deze browser gewist. Doorgaan?',
    clearData: 'Wis gegevens',
    clearDone: 'Alle opgeslagen gegevens zijn gewist.',

    storageUnavailable: 'Je voortgang kan in deze browser niet worden bewaard. Je kunt gewoon verder, maar sluit dit venster niet voor je klaar bent.',
    storageCorrupt: 'De opgeslagen voortgang was onleesbaar en is gewist. Importeer het bestand opnieuw om te beginnen.',
    storageSaveFailed: 'Je laatste keuze kon niet worden bewaard. Je kunt gewoon verder, maar sluit dit venster niet voor je klaar bent.',

    privacy: 'Alle gegevens blijven in je browser.',
    footerNote: 'HTML, CSS en JavaScript. Geen externe bibliotheken.',

    testsTitle: 'Tests',
    testsIntro: 'Deze pagina test de CSV-, import-, rangschikkings-, stempel-, toets-, voortgangs-, resultaat-, export-, opslag- en sessielogica zonder de app te openen.',
    testPassedLabel: 'geslaagd',
    testFailedLabel: 'mislukt',

    testsSummary: function (passed, total) {
      if (passed === total) {
        return 'Alle ' + total + ' tests geslaagd.';
      }

      return (total - passed) + ' van ' + total + ' tests mislukt.';
    }
  };
})(window);
