(function () {
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.site-nav');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
})();

// New-song email signup on the daily song pages (beta flag song_signup). site.js is on every
// page, including the pads build_pads.py writes, so they need no change for this. Without the
// app's API (plain static hosting) the fetch fails and nothing is shown.
(function () {
  if (location.pathname.indexOf('/songs/') !== 0) return;
  var hero = document.querySelector('.pad-hero .section-inner');
  if (!hero || !window.fetch) return;
  fetch('/api/flags/', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (d) {
      if (!d || !d.flags || !d.flags.song_signup) return;
      var form = document.createElement('form');
      form.className = 'song-signup';
      form.style.cssText = 'display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin-top:1rem';
      form.innerHTML = '<label for="ss-email" style="font-weight:600">Get each Daily Banger by email</label>' +
        '<input id="ss-email" type="email" required placeholder="you@example.com" style="font:inherit;color:inherit;background:rgba(0,0,0,.35);border:1px solid rgba(250,117,0,.3);border-radius:10px;padding:.45rem .7rem">' +
        '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">' +
        '<button class="btn btn-primary" type="submit">Sign up</button><span class="ss-msg" role="status" style="font-size:.9rem"></span>';
      hero.appendChild(form);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = form.querySelector('.ss-msg');
        fetch('/api/subscribe/', {
          method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.querySelector('#ss-email').value, website: form.querySelector('[name=website]').value, source: 'songs_page' })
        }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (x) {
          msg.textContent = x.status === 'already_subscribed' ? "You're already on the list." :
            x.ok ? 'Check your inbox for a link to confirm.' : 'Could not sign you up. Try again later.';
        }).catch(function () { msg.textContent = 'Could not sign you up. Try again later.'; });
      });
    })
    .catch(function () {});
})();

// Home page: put the newest daily song in the frame. The song builder writes songs.json, newest
// first; until it exists the frame keeps its plain link to the songs page.
(function () {
  var box = document.getElementById('today');
  if (!box || !window.fetch) return;
  fetch('/songs/songs.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    var s = d && d.songs && d.songs[0];
    if (!s || !/^[\w-]+$/.test(s.slug)) return;
    var n = new Date();
    var today = [n.getFullYear(), ('0' + (n.getMonth() + 1)).slice(-2), ('0' + n.getDate()).slice(-2)].join('-');
    box.href = '/songs/' + s.slug + '/';
    box.querySelector('b').textContent = s.date === today ? "Today's Daily Banger" : 'Latest Daily Banger';
    box.querySelector('strong').textContent = s.title;
    box.querySelector('.today-words span').textContent = 'Play it and read the story';
    if (s.cover) box.querySelector('img').src = '/songs/' + s.slug + '/cover.jpg';
  }).catch(function () {});
})();

// Movement (motion.css and motion.js) for every page that has this script. Take this block out to keep the site still.
(function () {
  var css = document.createElement('link'), js = document.createElement('script');
  css.rel = 'stylesheet'; css.href = '/motion.css';
  js.src = '/motion.js';
  css.onload = function () { document.body.appendChild(js); };
  document.head.appendChild(css);
})();
