// Coming from the opening, the same logo is held here until everything is ready.
(() => { const n = Opening.mem('hello'); Opening.mem('hello', null); if (n) Opening.still('Hi ' + n); })();
