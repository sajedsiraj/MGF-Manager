// Starts the opening straight away, before the rest of the app has loaded. Moving over from the managers' side isn't opening the app, so it's skipped then.
// A phone a manager has used goes straight to the managers' side, which plays the opening itself, so the logo never has to survive a change of page. If they've been signed out, the server sends them back here.
(() => {
  const quiet = Opening.mem('quiet'), opened = Opening.mem('opened'), sent = Opening.mem('sent'), inside = /^#(shifts|tasks|stock|team|pay|till)$/.test(location.hash); Opening.mem('quiet', null);
  let manager = false; try { manager = ['mgf-side', 'mgf-till', 'mgf-sales'].some((k) => localStorage.getItem(k)); } catch (e) {}
  if (manager && !quiet && !opened && !sent && !location.hash) { Opening.mem('sent', '1'); document.documentElement.classList.add('opening'); location.replace('/manage/'); return; }
  Opening.mem('opened', '1'); if (quiet || (opened && inside)) return; Opening.play('');
})();
