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
    tagline: 'Projectvoorstellen van sterk naar zwak rangschikken.',

    introTitle: 'Het skelet staat',
    introBody: 'De app draait rechtstreeks vanaf je schijf. Geen server, geen buildstap en geen netwerkverbinding nodig.',
    nextStep: 'De volgende stap is een CSV-bestand met voorstellen importeren.',

    privacy: 'Alle gegevens blijven in je browser.',
    footerNote: 'HTML, CSS en JavaScript. Geen externe bibliotheken.',

    testsTitle: 'Tests',
    testsIntro: 'Deze pagina test de CSV- en rangschikkingslogica zonder de app te openen.',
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
