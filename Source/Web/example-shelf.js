// SPDX-License-Identifier: MIT
// The films shown under Examples, in order. Each has a still made by Source/Tools/make-example-stills.cjs.
// Older studies stay in PulseExamples for the checks that use them, but are not offered here.
(function () {
  'use strict';
  const groups = [
    ['Films that follow a song', ['Sound + Pulse / Long way up', 'Sound + Pulse / Afterglow drive', 'Sound + Pulse / Window seat']],
    ['Made for a beat', ['Four on the floor', 'Paper party', 'Acid lines', 'Warm strobes', 'Low end', 'Graphic groove']],
    ['Words and posters', ['Loud words', 'Out tonight', 'Make room', 'Words in motion', 'Layered · Coast radio']],
    ['From one picture', ['One picture, six ways']],
    ['Pixel worlds', ['Pixel world / Orbital reef', 'Pixel world / Neon causeway', 'Pixel world / Quiet signal', 'Pixel world / Chromatic undertow', 'Pixel world / Tidal circuit', 'Pixel world / Night garden']],
    ['Water and sky', ['Water / Sunset swell', 'Water / Midnight neon', 'Water / Liquid chrome', 'Water / Contour currents', 'Atmosphere · Northern passages']],
    ['Space', ['Space · Signal and gravity', 'Space · Quiet orbit']],
    ['Scenery', ['Scenery · Filament ravines', 'Scenery · Sculpted strata', 'Scenery · Woven passages', 'Experimental · Neon transit']],
    ['Drawn collections', ['Optical journey', 'Optical architecture', 'Paper rhythm', 'After hours', 'Afterglow', 'Tide and drift']],
    ['Light and pattern', ['Original · Feedback atlas', 'Original · Colour instruments', 'Experimental · Living contours']],
    ['Built in the workshop', ['Build your own · Record night', 'Build your own · City lights', 'Build your own · Orbit emblem']],
  ];
  const plain = (name) => name.replace(/^[^/·]+ [/·] /, '');
  const stills = window.PulseExampleStills || {};
  const chooser = document.getElementById('examples');
  chooser.replaceChildren(new Option('Examples…', ''));
  for (const [title, names] of groups) {
    const group = document.createElement('optgroup');
    group.label = title;
    for (const name of names) if (PulseExamples[name]) group.append(new Option(plain(name), name));
    chooser.append(group);
  }
  function open(name) {
    const extra = [...chooser.options].some((o) => o.value === name) ? null : new Option(name, name);
    if (extra) chooser.add(extra);
    chooser.value = name;
    chooser.dispatchEvent(new Event('change', { bubbles: true }));
    extra?.remove();
  }
  window.PulseExampleShelf = { groups, plain, stills, open };
})();
