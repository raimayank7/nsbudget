/* NSBudget home page visit counter (owner 11 Dec 2026). Adds this browser's visit once a day and shows the total once it
   passes 10,000; until then, or when the counter does not answer, the line stays hidden. Only on the website home page,
   never inside the app. */
(function () {
  var API = 'https://nsbudget-count.send-meet.workers.dev', SHOW_FROM = 10000, KEY = 'nsbudget-home-counted';
  var el = document.querySelector('[data-count]');
  /* only on the real site: test copies and previews must not count or show errors */
  if (!el || !window.fetch || location.hostname !== 'budget.niveshsahayak.in') return;
  var d = new Date(), today = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), counted = '';
  try { counted = localStorage.getItem(KEY) || ''; } catch (e) { /* private window: counts each time, the server limits it */ }
  var ask = counted === today ? fetch(API + '/total') : fetch(API + '/hit', { method: 'POST' });
  ask.then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j || typeof j.n !== 'number') return;
    if (counted !== today) { try { localStorage.setItem(KEY, today); } catch (e) { /* fine */ } }
    if (j.n < SHOW_FROM) return;
    el.textContent = j.n.toLocaleString('en-IN') + ' visits from people looking after their money.';
    el.hidden = false;
  }).catch(function () { /* the counter is optional */ });
})();
