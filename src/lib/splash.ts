// Blessing screen shown when the installed app (home-screen icon) is opened: Swamy's photo
// (public/Swamy.jpg) in the centre with "LOVE ALL - SERVE ALL" below, for about 2 seconds, then
// it fades away. A tap skips it. Shown once per app launch (sessionStorage), never in a normal
// browser tab. Add ?splash=1 to any URL to see it in a browser (for checking the design).
//
// It is plain JavaScript run at the very start of <body> (see src/app/layout.tsx) and builds its
// own element outside React, so the page never flashes underneath and React hydration is untouched.
// The photo is precached by public/sw.js so it also shows offline.

export const SPLASH_IMAGE = "/Swamy.jpg";
export const SPLASH_BG = "#FFFDF8"; // keep in step with background_color in public/manifest.json

export const SPLASH_SCRIPT = `(function () {
  try {
    var force = /[?&]splash=1(&|$)/.test(location.search);
    var installed = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    if (!force && !installed) return;
    try { if (!force && sessionStorage.getItem('blessingShown')) return; sessionStorage.setItem('blessingShown', '1'); } catch (e) {}
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var el = document.createElement('div');
    el.id = 'blessing-splash';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', 'Bhagawan Sri Sathya Sai Baba. Love All, Serve All.');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
      'padding:24px 20px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 38%, #fff7e8 0%, ${SPLASH_BG} 55%, #fbf1e1 100%);' +
      'transition:opacity .5s ease;opacity:1;cursor:pointer;-webkit-tap-highlight-color:transparent;';
    el.innerHTML =
      '<img src="${SPLASH_IMAGE}" alt="" style="display:block;max-width:82vw;max-height:62vh;width:auto;height:auto;object-fit:contain;' +
      'border-radius:18px;box-shadow:0 10px 30px rgba(107,0,0,.18),0 0 0 6px rgba(184,134,11,.12);' + (still ? '' : 'animation:blessIn .7s ease both;') + '">' +
      '<div style="margin-top:28px;text-align:center;font-family:Georgia,\\'Times New Roman\\',serif;' + (still ? '' : 'animation:blessIn .9s .2s ease both;') + '">' +
        '<div style="color:#6b0000;font-weight:700;font-size:clamp(20px,6vw,30px);letter-spacing:.12em;">LOVE ALL - SERVE ALL</div>' +
        '<div style="margin:12px auto 0;width:64px;height:2px;background:#b8860b;opacity:.7;"></div>' +
        '<div style="margin-top:12px;color:#8a6d3b;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:13px;letter-spacing:.04em;">Sri Sathya Sai Seva Organisations · Coimbatore District</div>' +
      '</div>' +
      '<style>@keyframes blessIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}</style>';
    var done = false;
    function hide() {
      if (done) return; done = true;
      el.style.opacity = '0';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, still ? 0 : 520);
    }
    el.addEventListener('click', hide);
    document.body.appendChild(el);
    setTimeout(hide, 2200);
  } catch (e) {}
})();`;
