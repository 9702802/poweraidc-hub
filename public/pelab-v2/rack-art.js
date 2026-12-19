/* PE.LAB | Original cutaway rack. An orthographic illustration, not a wiring plan.
   Front panel and manifold use the same vertical coordinates for callouts. */
(function () {
  'use strict';
  let image;
  window.PERackArt = function () {
    if (image) return image;
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1080;
    const c = canvas.getContext('2d');
    c.scale(3, 3);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const dark = '#030d19', rim = '#48647c', ice = '#94faff';
    function gradient(x1, y1, x2, y2, ...colors) {
      const g = c.createLinearGradient(x1, y1, x2, y2);
      colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
      return g;
    }
    const across = (x, w, ...colors) => gradient(x, 0, x + w, 0, ...colors);
    const down = (y, h, ...colors) => gradient(0, y, 0, y + h, ...colors);
    const silver = (x, w) => across(x, w, '#486b80', '#b8d1d7', '#7697a9', '#335065', '#648399');
    const metal = (y, h) => down(y, h, '#b9d0d7', '#5f7c8f', '#29485e', '#4e7186', '#192e43');
    function rect(x, y, w, h, fill, edge, width = .45) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
      if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.strokeRect(x, y, w, h); }
    }
    function dot(x, y, r, fill, edge, width = .45) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = fill; c.fill();
      if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(); }
    }
    function line(points, stroke, w = .55) {
      c.beginPath();
      points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      c.strokeStyle = stroke; c.lineWidth = w; c.stroke();
    }
    function bolt(x, y, r = .78) {
      dot(x, y, r, dark, '#88a7b4', .35);
      line([[x - .3, y + .3], [x + .3, y - .3]], '#abc8d3', .3);
    }
    function lamp(x, y, w, h = 1, color = ice) {
      c.save(); c.shadowColor = color; c.shadowBlur = 9;
      rect(x, y, w, h, color); c.restore();
    }
    function vents(x, y, w, h, pitch = 2.3) {
      rect(x, y, w, h, dark, '#597488', .36);
      for (let i = pitch; i < w; i += pitch)
        rect(x + i - .6, y + .35, .68, h - .7, '#354b5d');
    }
    function fan(x, y, r) {
      c.save(); c.translate(x, y); c.scale(r, r);
      dot(0, 0, 1, '#030a12', '#778c99', .065);
      for (let i = 0; i < 8; ++i) {
        c.rotate(Math.PI / 4);
        c.beginPath(); c.moveTo(.12, -.17);
        c.bezierCurveTo(.47, -.16, .65, -.47, .71, -.46);
        c.quadraticCurveTo(.9, -.28, .83, .03);
        c.quadraticCurveTo(.67, .26, .15, .12);
        c.fillStyle = across(.15, .72, '#172c3c', '#507286', '#223547'); c.fill();
      }
      dot(0, 0, .26, '#122533', '#6a8693', .04);
      dot(0, 0, .1, '#354e5f');
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2); line([[.19, .19], [.78, .78]], '#06121e', .08);
      }
      c.restore();
    }
    // Main chassis, with a 0.65 rise per unit of depth on the front plane.
    function plane(kind, draw, forward = 0, offset = 0) {
      c.save();
      c.translate(31 - forward, 47 + forward * .445 + offset);
      if (kind === 'roof') c.transform(1, .205, 1, -.445, 0, 0);
      if (kind === 'side') c.transform(1, -.445, 0, 1, 150, 30.75);
      if (kind === 'front') c.transform(1, .205, 0, 1, 0, 0);
      draw();
      c.restore();
    }
    c.save(); c.translate(145, 313); c.scale(1, .22);
    const shadow = c.createRadialGradient(0, 0, 25, 0, 0, 141);
    shadow.addColorStop(0, '#000916c2'); shadow.addColorStop(1, '#00081000');
    rect(-142, -142, 284, 284, shadow);
    c.restore();
    plane('roof', () => {
      rect(0, 0, 150, 87, gradient(70, 0, 87, 78, '#526f82', '#30495f', '#73909f'), '#90acbf', .8);
      rect(5, 5, 140, 77, '#183248', '#95afbd', .7);
      rect(6, 6, 138, 75, gradient(0, 15, 116, 77, '#496579', '#223951', '#465d72'));
      for (const x of [12, 77]) {
        rect(x, 13, 61, 61, '#172f44', '#57788d');
        for (let i = 0; i < 15; i++) {
          const y = 17 + i * 3.7;
          rect(x + 4, y, 53, 2.15, '#071927');
          rect(x + 4, y + 2, 53, .5, '#6b8595');
        }
        rect(x + 29, 14, 3, 59, '#284058');
      }
      for (const x of [3, 74, 147]) for (const y of [3, 84]) bolt(x, y, 1.15);
      line([[0, 0], [150, 0], [150, 87]], '#b1d8e7', 1);
    });
    // Flexible hoses are painted in multiple passes so bends also catch light.
    const blue = ['#002253', '#0069a6', '#15beed', '#a1faff'];
    const orange = ['#552306', '#b84e13', '#ff8328', '#ffe3a6'];
    const braid = ['#000509', '#0a111d', '#1a3044', '#446076'];
    function hose(points, colors, size) {
      const paint = (dx, dy, width, color) => {
        c.save(); c.translate(dx, dy); c.beginPath(); c.moveTo(...points[0]);
        for (const p of points.slice(1)) {
          if (p.length === 6) c.bezierCurveTo(...p);
          else if (p.length === 4) c.quadraticCurveTo(...p);
          else c.lineTo(...p);
        }
        c.strokeStyle = color; c.lineWidth = width; c.stroke(); c.restore();
      };
      paint(.6, 1.65, size + 1.8, '#00050abc');
      paint(0, 0, size + 1, colors[0]); paint(0, 0, size, colors[1]);
      paint(-size * .12, -size * .12, size * .6, colors[2]);
      paint(-size * .2, -size * .21, size * .14, colors[3]);
    }
    plane('side', () => {
      rect(0, 0, 87, 261, across(0, 87, '#182e43', '#071725', '#1e3c52'), rim, .75);
      rect(5, 6, 76, 247, dark, '#3c596c');
      rect(7, 7, 72, 38, down(7, 38, '#304960', '#101f2e'), '#68859a');
      for (const x of [19, 42, 65]) {
        rect(x - 10.8, 12, 21.6, 22, '#101c28', rim);
        fan(x, 23, 9.6);
        vents(x - 9, 36, 18, 5);
      }
      for (const y of [47, 191, 249]) rect(4, y, 78, 4, metal(y, 4));
      for (let i = 0; i < 6; i++) {
        const y = 62 + i * 21;
        rect(5, y, 73, 19, down(y, 19, '#385469', '#0d202f', '#122c40'), '#4a667b');
        vents(8, y + 4, 15, 11, 2.4);
        rect(25, y + 3, 14, 13, '#112635', '#62798c');
        rect(50, y + 2, 24, 15, dark);
        for (let j = 0; j < 3; j++) rect(52, y + 4 + j * 4, 20, 1.4, '#3d546b');
      }
      rect(6, 197, 74, 50, across(6, 74, '#19324a', '#071222', '#243951'), '#456478');
      for (const y of [199, 215, 231]) {
        rect(6, y, 73, 14, '#182c3e', rim);
        rect(7, y, 3, 14, '#cb902c');
        vents(12, y + 2, 45, 10);
        bolt(75, y + 7);
      }
      for (let i = 0; i < 3; i++) {
        const x = 67 + i * 3.8;
        hose([[x, 45], [x, 125], [x, 198], [x, 226, 46 + i * 4, 226 + i * 5], [36, 226 + i * 5]], braid, 2.8);
      }
      for (let i = 0; i < 6; i++) {
        const y = 62 + i * 21;
        hose([[59, y + 7], [42, y + 7], [40, y + 7, 37, y + 11], [34, y + 14, 28, y + 14]], orange, 2.5);
        hose([[44, y + 4], [37, y + 4], [33, y + 4, 30, y + 7], [28, y + 7]], blue, 2.5);
        for (const j of [4, 11]) rect(24, y + j, 5, 5, metal(y + j, 5), dark, .6);
      }
      for (const [x, color, k] of [[44, blue, 0], [59, orange, 1]]) {
        const y = 202 + k * 11;
        hose([[x - 10, 53], [x, 53, x, 62], [x, y - 7], [x, y, x - 7, y], [31, y]], color, 5.8);
        rect(x - 13, 49, 5, 8, metal(49, 8), dark);
        rect(27, y - 4, 7, 8, metal(y - 4, 8), dark);
        for (const j of [62, 97, 139, 181]) {
          rect(x - 4.4, j, 8.8, 4, silver(x - 4.4, 8.8), dark, .7);
          rect(x - 4, j + 3, 8, .6, '#bfdee6');
        }
      }
      for (const x of [0, 80]) {
        rect(x, 0, 7, 261, across(x, 7, '#0a1929', '#314f68', '#203950', '#0d1e2c'), rim);
        for (let y = 6; y < 258; y += 21) bolt(x + 3.5, y);
      }
      rect(0, 254, 87, 7, down(254, 7, '#324d63', '#061626'), '#466179');
      line([[0, 0], [87, 0]], '#85b5c9', .8);
    });
    // Front frame, twin power shelves, network panel and battery cassettes.
    plane('front', () => {
      rect(0, 0, 150, 261, dark, '#66869b', .8);
      for (const x of [0, 142]) {
        rect(x, 0, 8, 261, across(x, 8, '#627d91', '#29465c', '#102235', '#44637a'), '#7998ab');
        for (let y = 9; y < 254; y += 10.5) {
          rect(x + 2.4, y, 3, 4, '#061320', '#486276', .3);
          if (y % 21 === 9) bolt(x + 4, y + 2);
        }
      }
      for (const y of [0, 254]) {
        rect(.2, y, 149.6, 7, down(y, 7, '#4c6d82', '#213d54', '#0c192b'), '#809eaf');
        bolt(4, y + 3.5); bolt(146, y + 3.5);
      }
      lamp(11, 2.7, 47, 1.1, '#68efff');
      rect(60, 2.7, 79, 1.1, '#688c9e');
      for (const y of [8, 27]) for (let i = 0; i < 5; i++) {
        const x = 9 + i * 26.5;
        rect(x, y, 25.7, 17.6, silver(x, 26), '#b4c9d1');
        rect(x + .9, y + 1, 16.1, 15.4, '#1b303e', dark);
        fan(x + 8.9, y + 8.8, 7);
        rect(x + 18.2, y + 1.8, 6, 14, '#122231', rim);
        rect(x + 19.3, y + 3, 3.8, 4, '#ffc544');
        rect(x + 20.2, y + 7.5, 2.2, 4.8, '#456075');
        lamp(x + 20, y + 13.1, 2.6, 1, '#6bfbc8');
      }
      rect(8, 47, 134, 12.5, down(47, 12, '#416378', '#152a3b', '#193044'), '#809dae');
      for (const x of [12, 79]) {
        for (let i = 0; i < 8; i++) {
          const xx = x + i * 7.4;
          rect(xx, 49, 6.2, 4.8, '#030a14', '#788e9f');
          rect(xx + 1, 49.4, 4.2, .9, '#987036');
          lamp(xx, 55, 1.6, 1, i % 3 ? '#6cefc4' : '#ffc94b');
        }
        lamp(x, 58.2, 58, .8, '#56f0ff');
      }
      rect(9, 189, 132, 7.5, '#142a40', rim);
      vents(12, 190.5, 126, 4.5, 3);
      for (const y of [199, 215, 231]) for (const x of [9, 76]) {
        rect(x, y, 65, 14.4, down(y, 14.4, '#ffe481', '#fac044', '#da8b1b', '#7e4610'), '#d8a34e');
        rect(x + 1.5, y + 1.4, 62, 11.3, across(x, 63, '#d08317', '#ffc446', '#dda02d'), '#ffd668');
        rect(x + 10, y + 3.2, 36, 7.7, '#3e2e17', '#ffe6a0');
        vents(x + 14, y + 4.3, 28, 5.6, 2);
        for (const u of [x + 2.8, x + 58.2]) {
          rect(u, y + 1.6, 4, 11, '#2a251f');
          rect(u + 1, y + 2.5, 2, 9, metal(y + 2.5, 9));
        }
        rect(x + 49, y + 2, 7, 10.3, '#1b2830', '#a5711a');
        for (let i = 0; i < 3; i++) rect(x + 50.5, y + 3.6 + i * 2.6, 4, 1.3, i ? '#60eed1' : '#516359');
      }
      rect(8, 247, 134, 5.5, '#243d4e', '#59778b');
      for (let i = 0; i < 8; i++) rect(10 + 16.6 * i, 248, 14, 3.6, dark);
    });
    function tray() {
      rect(8, 0, 134, 19, down(0, 19, '#86a6b7', '#264154', '#122637', '#345469'), '#9dbcca', .65);
      rect(9, .9, 132, 1, '#7fa4b9');
      rect(9, 17.5, 132, 1.2, '#04131c');
      for (const x of [10, 134]) {
        rect(x, 2, 6, 14.8, '#101d2e', '#658698');
        rect(x + 1, 3, 4, 12.7, silver(x + 1, 4), '#1c3543');
        rect(x + 1, 11.8, 4, 3.6, '#ca922f');
      }
      for (const x of [18, 78]) {
        rect(x, 2.4, 54, 14.3, '#0b1721', '#718fa4');
        vents(x + 1.4, 4, 34, 10.8, 1.9);
        rect(x + 2, 8.7, 33, 1, '#1f3544');
        for (let i = 0; i < 2; i++) {
          const xx = x + 37.5 + 7.3 * i;
          rect(xx, 4.2, 6, 5.8, '#07101c', '#7d98a7');
          rect(xx + 1.4, 5, 3.2, .8, '#d39a3e');
          rect(xx, 11.5, 6, 2.6, '#355066', '#16232c');
          lamp(xx + .6, 12.1, 1.5, 1.2, i ? '#79dadf' : '#73f7b6');
        }
        lamp(x + 2, 15.3, 31.8, 1, '#4eeafb');
      }
      rect(73, 3, 4, 13.2, silver(73, 4), '#122638');
      bolt(75, 5); bolt(75, 14.2);
    }
    for (let i = 0; i < 6; i++)
      if (i !== 2) plane('front', tray, 0, 62 + i * 21);
    // One drawer extends beyond the plane of the frame, exposing cold plates.
    const extension = 20, height = 104;
    plane('front', () => rect(7, 19, 135, 20, down(19, 20, '#000a15ed', '#020d18ab', '#000b1600')), 0, height);
    plane('roof', () => {
      rect(8, 0, 134, extension, '#152f40', '#92aebd');
      rect(10, 1, 130, extension - 2, '#094047', '#5d8792');
      for (let x = 12; x < 137; x += 4) {
        rect(x, 2, 1.2, 16, '#1b6662');
        rect(x, 3, 1, 1, '#efc97c');
      }
      for (const x of [14, 46, 78, 110]) {
        rect(x, 3, 25, 14, '#0b222c', '#a99a67');
        rect(x + 1, 4, 23, 12, silver(x + 1, 23), ice);
        rect(x + 5, 5, 15, 10, down(5, 10, '#3e6676', '#21465a'), rim);
        for (let i = 0; i < 6; i++) rect(x + 6 + 2.3 * i, 6, .8, 8, '#7ca4ad');
        dot(x + 2.6, 10, 1.3, '#36c8ef'); dot(x + 22.2, 10, 1.3, '#f69239');
      }
    }, extension, height);
    plane('side', () => {
      rect(0, 0, extension, 19, down(0, 19, '#4c6b80', '#223f54', '#122331'), '#7697a8');
      vents(2, 4, extension - 4, 11, 2.4);
    }, extension + 8, height - 8 * .65);
    plane('front', tray, extension, height);
    image = canvas.toDataURL('image/png');
    return image;
  };
})();
