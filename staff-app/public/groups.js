// The shop's two stock lists, in the order you'd walk through them. Shared by the Stock tab and the managers' Items.
window.AREAS = [['front', 'Front', ['Drinks', 'Ice cream', 'Syrups & toppings', 'Desserts', 'Fruit', 'Takeaway boxes & bags', 'Cleaning']], ['kitchen', 'Kitchen', ['Meat & chicken', 'Vegetables & toppings', 'Cheese & dairy', 'Bread & pizza bases', 'Fries & sides', 'Sauces', 'Dry goods']]];

// Copies what's low or out, then offers to open WhatsApp with the same words already typed. Used by both Stock and Items.
window.sendLow = (stock, date, ui) => {
  const { h, sheet, list, toast } = ui, order = window.AREAS.flatMap((a) => a[2]), at = (x) => { const i = order.indexOf(x.category); return i < 0 ? 99 : i; };
  const of = (s) => stock.filter((x) => x.state === s).sort((a, b) => at(a) - at(b) || a.name.localeCompare(b.name)).map((x) => x.name), out = of('out'), low = of('low');
  if (!out.length && !low.length) return toast('Nothing is marked low or out.');
  const part = (t, l) => (l.length ? '\n\n*' + t + '*\n' + l.map((n) => '- ' + n).join('\n') : ''), text = '*Stock, ' + date.replace(',', '') + '*' + part('Out', out) + part('Low', low);
  // Phones only allow copying straight from the tap, so nothing may come before this.
  const old = () => { const t = h('textarea', { readOnly: true, value: text, style: 'position:fixed;opacity:0' }); (document.querySelector('dialog[open]') || document.body).append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); return ok; };
  let done; try { done = navigator.clipboard.writeText(text).then(() => true, old); } catch (e) { done = Promise.resolve(old()); }
  return done.then((ok) => { const d = sheet({ title: ok ? 'Copied' : 'Low and out', body: [
    h('p.note', ok ? 'Now send it on WhatsApp. Pick the chat and it’s already typed, or paste it in.' : 'Open WhatsApp and pick the chat. It’s already typed.'),
    h('a.btn.fill.wide', { href: 'https://wa.me/?text=' + encodeURIComponent(text), target: '_blank', rel: 'noopener', onclick: () => setTimeout(() => d.shut(), 300) }, 'Open WhatsApp'),
    [['Out', out], ['Low', low]].filter(([, l]) => l.length).map(([t, l]) => h('section.sec', h('header', h('h2', t)), list(l.map((n) => h('div.row', h('span.mid', h('span.t', n)))))))] }); });
};
