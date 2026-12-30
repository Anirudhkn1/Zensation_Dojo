/* ZENSATION DOJO — "What we do" backdrop: the dojo hall in late sun (engine in js/scene.js).
   lan = lantern hooks [x, y, height] in image space, nearest first, exported with the render; rays = sun from the shoji [x, y, angle, strength]. */
(function () {
  'use strict';
  const sec = document.getElementById('what'); if (!sec || !window.ZDScene) return;
  const q = (s) => sec.querySelector(s), look = { maps: 'gz', haze: [1.0, 0.72, 0.42, 0.10], flick: 0.34 };
  ZDScene.mount({
    section: sec, cam: q('.dojo__cam'), art: q('.dojo__world'), above: q('.dojo__vig'), drift: { dust: true, density: 1.5 }, walk: 0.34, wind: 0.35,
    sets: {
      wide: { ...look, base: 'assets/scenes/dojo-wide', aspect: 16 / 9, vp: [0.5, 0.533], rays: [0.06, 0.22, 0.52, 0.30],
        lan: [[0.0439, -0.0083, 0.1707], [0.9561, -0.0083, 0.1707], [0.2245, 0.2062, 0.1036], [0.7755, 0.2062, 0.1036], [0.3026, 0.2990, 0.0744], [0.6974, 0.2990, 0.0744], [0.3462, 0.3508, 0.0580], [0.6538, 0.3508, 0.0580]] },
      tall: { ...look, base: 'assets/scenes/dojo-tall', aspect: 9 / 16, vp: [0.5, 0.545], rays: [-0.10, 0.34, 0.62, 0.26],
        lan: [[-0.0246, 0.3526, 0.0624], [1.0246, 0.3526, 0.0624], [0.0909, 0.3950, 0.0488], [0.9091, 0.3950, 0.0488]] }
    }
  });
})();
