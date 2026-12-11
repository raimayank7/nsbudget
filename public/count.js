/* NSBudget home page: how many people use NSBudget (owner 11 Dec 2026). The installed app counts itself once (ui/usage.ts);
   this page only reads the total, and shows it once it passes 10,000. Until then, or when the counter does not answer, the
   line stays hidden. */
(function () {
  var API = 'https://nsbudget-count.send-meet.workers.dev', SHOW_FROM = 10000;
  var el = document.querySelector('[data-count]');
  if (!el || !window.fetch) return;
  fetch(API + '/total', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j || typeof j.n !== 'number') return;
    if (j.n < SHOW_FROM) return;
    el.textContent = 'Used by ' + j.n.toLocaleString('en-IN') + ' people looking after their money.';
    el.hidden = false;
  }).catch(function () { /* the counter is optional */ });
})();
