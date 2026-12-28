/* „App laden“ führt am iPhone und iPad in den App Store, unter Android zu Google Play, am Computer weiter
   zum Download-Bereich der Startseite. Das Store-Ziel samt Kampagne steht schon als Abzeichen auf der Seite. */
(() => {
  'use strict';
  const { userAgent, maxTouchPoints } = navigator;
  // iPads melden sich als Mac. Ein echter Mac hat keinen Touchscreen.
  const apple = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  // Große Android-Tablets fordern die Desktop-Ansicht an und melden sich dann als Linux.
  const android = /Android/.test(userAgent) || (/X11; Linux/.test(userAgent) && maxTouchPoints > 1);
  const kennung = apple ? 'id1662507346' : android ? 'id=com.notenrechner.App' : '';
  const ziel = kennung && document.querySelector(`a[href*="${kennung}"]`);
  if (!ziel) return;
  // Erst beim Antippen, damit der Link im Seitentext ein interner bleibt. pointerdown deckt langes Drücken ab.
  const tauschen = event => {
    const link = event.target.closest('a[href="/#app-download"]');
    if (link) link.href = ziel.href;
  };
  for (const art of ['pointerdown', 'click']) document.addEventListener(art, tauschen, true);
})();
