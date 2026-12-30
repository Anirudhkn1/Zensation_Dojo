/* ZENSATION DOJO — Events backdrop: a living matsuri street (engine in js/scene.js).
   lan = lantern hooks [x, y, height] in image space, nearest first, exported with the render; steam = griddles [x, y, size]. */
(function () {
  'use strict';
  const sec = document.getElementById('events'); if (!sec || !window.ZDScene) return;
  const q = (s) => sec.querySelector(s), look = { maps: 'gz', stars: true, haze: [0.95, 0.55, 0.30, 0.17] };
  ZDScene.mount({
    section: sec, cam: q('.fest__cam'), art: q('.fest__art'), above: q('.fest__vig'),
    sets: {
      wide: { ...look, base: 'assets/fest/street-wide', aspect: 16 / 9, vp: [0.5, 0.697],
        lan: [[0.8009, -0.0116, 0.1797], [0.1666, -0.0093, 0.1791], [0.7445, 0.1392, 0.1476], [0.2300, 0.1407, 0.1472], [0.7055, 0.2245, 0.1248], [0.2738, 0.2256, 0.1245], [0.6771, 0.2712, 0.1076], [0.3058, 0.2719, 0.1074], [0.6554, 0.2931, 0.0944], [0.3302, 0.2937, 0.0942]],
        steam: [[0.905, 0.80, 0.17], [0.765, 0.715, 0.09], [0.012, 0.83, 0.17]] },
      tall: { ...look, base: 'assets/fest/street-tall', aspect: 9 / 16, vp: [0.5, 0.69],
        lan: [[0.9519, 0.3336, 0.0868], [0.0044, 0.3343, 0.0866], [0.8968, 0.3513, 0.0761], [0.0665, 0.3518, 0.0760], [0.8548, 0.3841, 0.0682], [0.1138, 0.3845, 0.0681], [0.8219, 0.4278, 0.0621], [0.1510, 0.4281, 0.0620], [0.7943, 0.4560, 0.0569], [0.1821, 0.4563, 0.0568]] }
    }
  });
})();
