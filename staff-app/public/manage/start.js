// Opening the app, or just signed in: the logo plays here while everything loads behind it.
(() => {
  const hello = Opening.mem('hello'), opened = Opening.mem('opened'); Opening.mem('hello', null); Opening.mem('opened', '1'); let name = ''; try { name = localStorage.getItem('mgf-side') || ''; } catch (e) {}
  if (hello || !opened) Opening.play(hello || (name && 'Hi ' + name));
})();
