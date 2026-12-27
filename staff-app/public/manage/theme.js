/* Set the chosen appearance before anything is drawn. Black unless someone picks otherwise. */
var systemDark = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  var t; try { t = localStorage.getItem('mgf-theme'); } catch (e) {}
  var light = t === 'light' || (t === 'auto' && !systemDark.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]').content = light ? '#FAF4E8' : '#0B0807';
}
applyTheme(); systemDark.addEventListener('change', applyTheme);
