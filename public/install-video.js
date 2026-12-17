/* The install video for this visitor's device and browser (owner, 13 Dec 2026: "show the Shorts on the home page according to
   their device and browser"). Twelve Gullu Shorts on YouTube, one per browser. Until the visitor taps play, the card is only a
   picture from this site: nothing is loaded from YouTube or Google. Tapping play loads the video from YouTube's privacy-enhanced
   address (youtube-nocookie.com); YouTube's own privacy policy then applies, as the privacy policy says. Website only, never in /app/. */
(function () {
  var V = {
    'and-chrome': ['HA9zpUTRWeU', 'Chrome on Android', 47], 'and-brave': ['kTUdAIWYUvY', 'Brave on Android', 39],
    'and-edge': ['-d7t3so973o', 'Microsoft Edge on Android', 41], 'and-samsung': ['3b0zmF4bpIk', 'Samsung Internet on Android', 40],
    'and-firefox': ['BgIaPFvhZnU', 'Firefox on Android', 39], 'and-cannot': ['Jes0YnPoEIY', 'this browser on Android', 37],
    'ios-safari': ['YNN-WsoM_1Y', 'Safari on iPhone and iPad', 53], 'ios-other': ['4kxiXgNCjT0', 'this browser on iPhone and iPad', 36],
    'pc-chrome': ['GxW8rXRHzcA', 'Chrome on a computer', 52], 'pc-edge': ['xUFrGb3Hl8w', 'Microsoft Edge on a computer', 50],
    'pc-brave': ['GkkMZWeCOwY', 'Brave on a computer', 41], 'pc-cannot': ['cjtS30zmaD8', 'this browser on a computer', 30],
  };
  var PLAYLIST = 'https://www.youtube.com/playlist?list=PLNSjxdY0tTbw';
  var box = document.querySelector('[data-install-video]');
  if (!box) return;
  /* the Hindi and Punjabi home pages are one folder down (data-base="../") */
  var base = box.getAttribute('data-base') || './';
  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  /* the browsers inside other apps (Instagram, Facebook, LinkedIn, Snapchat, Google app web views) cannot install apps */
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|Line\/|; wv\)|GSA\//.test(ua);
  function pick(brave) {
    if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\//.test(ua) || inApp ? 'ios-other' : 'ios-safari';
    if (android) {
      if (inApp || /DuckDuckGo/.test(ua)) return 'and-cannot';
      if (/SamsungBrowser/.test(ua)) return 'and-samsung';
      if (/EdgA\//.test(ua)) return 'and-edge';
      if (/Firefox\//.test(ua)) return 'and-firefox';
      if (brave) return 'and-brave';
      if (/Chrome\//.test(ua) && !/OPR\/|YaBrowser|UCBrowser|MiuiBrowser|HeyTapBrowser|VivoBrowser/.test(ua)) return 'and-chrome';
      return '';
    }
    if (/Edg\//.test(ua)) return 'pc-edge';
    if (/Firefox\//.test(ua) || (/Safari\//.test(ua) && !/Chrome\//.test(ua))) return 'pc-cannot';
    if (brave) return 'pc-brave';
    if (/Chrome\//.test(ua) && !/OPR\/|YaBrowser/.test(ua)) return 'pc-chrome';
    return '';
  }
  function show(key) {
    var all = '<p class="more">Using another browser? <a href="' + PLAYLIST + '" target="_blank" rel="noopener noreferrer">See all 12 install videos on YouTube</a></p>';
    if (!key) { box.innerHTML = all; box.hidden = false; return; }
    var v = V[key];
    box.innerHTML = '<button type="button" class="play" aria-label="Play the install video for ' + v[1] + ' (loads from YouTube)">' +
      '<img src="' + base + 'install/' + key + '.webp" alt="" width="360" height="640"><span class="tri" aria-hidden="true"></span></button>' +
      '<p class="cap"><strong>Watch Gullu install it with ' + v[1] + '</strong> · ' + v[2] + ' seconds</p>' +
      '<p class="note">Plays from YouTube when you tap it.</p>' + all;
    box.dataset.key = key;
    box.hidden = false;
    box.querySelector('.play').addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + v[0] + '?autoplay=1&playsinline=1&rel=0';
      f.title = 'How to install NSBudget with ' + v[1];
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      var b = box.querySelector('.play');
      b.parentNode.replaceChild(f, b);
      f.focus();
    });
  }
  /* Brave says so only when asked */
  if (navigator.brave && navigator.brave.isBrave) navigator.brave.isBrave().then(function (b) { show(pick(b)); }, function () { show(pick(false)); });
  else show(pick(false));
})();
