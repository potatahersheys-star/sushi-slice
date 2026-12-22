/* Sushi Slice — installing the game as an app (a PWA, "progressive web app").
   Starts the offline helper (sw.js) and runs the "Get the app" card in Settings. manifest.webmanifest gives the app its name and icons. */
(function () {
  'use strict';
  const SS = window.SS;
  const $ = s => document.querySelector(s);
  const ua = navigator.userAgent;
  const web = location.protocol === 'https:' || location.protocol === 'http:';
  let offer = null, justInstalled = false; // offer: the browser's install prompt, kept until Install is tapped

  // The offline helper only runs on a website, not when index.html is opened as a file.
  if (web && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* the game works without it */ }); });
  }

  const standalone = window.matchMedia ? matchMedia('(display-mode: standalone)') : null;
  const isApp = () => (standalone && standalone.matches) || navigator.standalone === true;
  const isApple = () => /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const isMacSafari = () => /Macintosh/.test(ua) && /Version\/[\d.]+.*Safari/.test(ua);

  function render() {
    let msg;
    if (isApp()) msg = 'You’re playing the installed app. It works without the internet too.';
    else if (justInstalled) msg = 'Installed! Open Sushi Slice from its app icon. It works without the internet.';
    else if (offer) msg = 'Play Sushi Slice like an app, with its own icon and window. It works without the internet too.';
    else if (!web) msg = 'Installing works when the game is opened from its website, not from a file on this computer.';
    else if (isApple()) msg = 'On iPhone or iPad, tap the <b>Share</b> button, then <b>Add to Home Screen</b>.';
    else if (isMacSafari()) msg = 'In Safari, choose <b>File → Add to Dock</b>.';
    else msg = 'Look for <b>Install</b> or <b>Add to Home screen</b> in your browser’s menu.';
    $('#app-text').innerHTML = msg;
    $('#app-install').hidden = !offer || isApp();
  }

  // Chrome, Edge and Android browsers say when the game can be installed; Safari never does.
  window.addEventListener('beforeinstallprompt', e => { offer = e; render(); });
  window.addEventListener('appinstalled', () => {
    offer = null;
    justInstalled = true;
    render();
    SS.ui.toast('Sushi Slice is installed!');
  });
  $('#app-install').addEventListener('click', () => {
    const o = offer;
    if (!o) return;
    offer = null;
    render();
    // if the player says no, the browser offers it again on a later visit
    Promise.resolve().then(() => o.prompt()).catch(() => {});
  });
  if (standalone && standalone.addEventListener) standalone.addEventListener('change', render);
  render();
})();
