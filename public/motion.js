/* Movement for the whole site. site.js loads this file and motion.css on every plain HTML page.
   Each move stands alone: set it to false in MOVES to drop it. Nobody who asks their device for
   less motion gets any of it, and without this file every page is simply still. */
(function () {
  var MOVES = {
    hover: true, // the drone hovers, its banner swinging under it
    sway: true,  // the musicians sway, all to one beat
    enter: true, // the band and the bull arrive as you reach them
    stamp: true, // headlines land like a stamp
    deal: true,  // punks, songs and covers are dealt like cards, and covers tilt under the pointer
    meter: true  // the skull's mohawk fills as you go down the page
  };

  var root = document.documentElement;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!window.IntersectionObserver || !window.CSS || !CSS.supports('translate', '1px')) return;

  var ENTER = { '.guitarist': 'slide', '.bassist': 'slide', '.banjo': 'pop', '.bull': 'charge' };
  var STAMP = '#listen h2, #collection h2, .poster h2 span, #overweb h2, .find h2, .song main h2';
  var DEAL = '.punks i, .stage, .city, .note, .song-rows li, .setlist li, .spin';
  var arrivals = null, onstage = null, armed = [];

  function all(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  // Only what is still below the screen waits for its cue, so nothing already in view blinks out.
  function arm(el, kind, order) {
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    el.classList.add('m-wait', 'm-' + kind);
    el.style.setProperty('--order', order || 0);
    armed.push(el);
    arrivals.observe(el);
  }
  function go(el) {
    arrivals.unobserve(el);
    el.classList.remove('m-wait');
    el.classList.add('m-go');
  }

  function stop() {
    if (arrivals) arrivals.disconnect();
    if (onstage) onstage.disconnect();
    armed.forEach(function (el) {
      el.classList.remove('m-wait', 'm-go', 'm-slide', 'm-pop', 'm-charge', 'm-stamp', 'm-deal');
      el.style.removeProperty('--order');
    });
    armed = [];
    Object.keys(MOVES).forEach(function (m) { root.classList.remove('move-' + m); });
    all('.m-on', function (el) { el.classList.remove('m-on'); });
  }

  function start(moves) {
    stop();
    if (calm.matches) return;
    Object.keys(MOVES).forEach(function (m) { if (moves[m]) root.classList.add('move-' + m); });

    arrivals = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting || e.boundingClientRect.bottom < 0) go(e.target); });
    }, { rootMargin: '0px 0px -14% 0px', threshold: 0.12 });
    // Loops run only while they can be seen.
    onstage = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('m-on', e.isIntersecting); });
    });

    if (moves.enter) Object.keys(ENTER).forEach(function (sel) { all(sel, function (el) { arm(el, ENTER[sel]); }); });
    if (moves.stamp) all(STAMP, function (el) { arm(el, 'stamp', el.matches('span') ? Array.prototype.indexOf.call(el.parentNode.children, el) * 3 : 0); });
    if (moves.deal) all(DEAL, function (el) { arm(el, 'deal', el.matches('.punks i, .spin') ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0); });
    all('.delivery, .guitarist, .bassist, .banjo, .ask img', function (el) { onstage.observe(el); });
    measure();
  }

  /* ---- covers tilt towards the pointer ---- */
  if (window.matchMedia('(hover: hover)').matches) {
    all('.sleeve, .today', function (el) {
      el.addEventListener('pointermove', function (e) {
        if (!root.classList.contains('move-deal')) return;
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'perspective(900px) rotateX(' + (-y * 9).toFixed(2) + 'deg) rotateY(' + (x * 9).toFixed(2) + 'deg)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* ---- the mohawk meter: a small skull that appears once the logo has scrolled away ---- */
  // Each bar of the mohawk in logo-skull.svg (162 x 260): left, right, top, bottom.
  var BARS = [[0, 24, 54.6, 88], [24, 46, 37, 82], [46, 70, 18.6, 76], [70, 94, 0, 76], [94, 117, 18.3, 76], [117, 139, 38.8, 82], [139, 162, 55, 88]];
  var meter = document.createElement('a');
  meter.className = 'mohawk';
  meter.href = '#main';
  meter.setAttribute('aria-label', 'Back to the top');
  meter.innerHTML = '<img src="/assets/brand/skull-dim.svg" alt=""><img class="bars" src="/assets/brand/skull-bars.svg" alt="">';
  meter.addEventListener('click', function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.body.appendChild(meter);
  var bars = meter.querySelector('.bars'), queued = false;
  function measure() {
    queued = false;
    var far = root.scrollHeight - window.innerHeight, p = far > 0 ? Math.min(1, Math.max(0, window.scrollY / far)) : 0;
    meter.classList.toggle('is-up', window.scrollY > 260);
    var pts = BARS.map(function (b, i) {
      var fill = Math.min(1, Math.max(0, p * 1.6 - i * 0.1)); // the left bars lead, the right ones catch up
      var y = (b[3] - (b[3] - b[2]) * fill) / 2.6;
      return (b[0] / 1.62).toFixed(1) + '% ' + y.toFixed(2) + '%,' + (b[1] / 1.62).toFixed(1) + '% ' + y.toFixed(2) + '%';
    });
    bars.style.clipPath = 'polygon(0% 100%,' + pts.join(',') + ',100% 100%)';
  }
  window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(measure); } }, { passive: true });
  window.addEventListener('resize', measure);

  start(MOVES);
  calm.addEventListener('change', function () { start(MOVES); });
  window.mwpMotion = function (moves) { start(moves || MOVES); }; // start again, with some moves off: mwpMotion({ sway: true })
})();
