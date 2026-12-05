// Low-poly details for the catch card. All parts use the existing body or fin batch.
(function () {
  const TW = window.TW;
  const PI = Math.PI;

  function details(id, { grid, cone, tube, oval, yT, yB, hw }) {
    const sides = [-1, 1];
    const lamp = (x, y, z, r) => oval(x, y, z, r, r, r * 0.65, 5, 4, 3);
    const lamps = (count, x0, length, height, width, size) => {
      for (const side of sides) for (let i = 0; i < count; i++) {
        const x = x0 + length * i / (count - 1);
        lamp(x, -yB(x) * height, side * hw(x) * width, size * (1 - 0.32 * i / count));
      }
    };
    const tooth = (x, y, z, dy, length) => cone(x, y, z, -0.24, dy, -z, 0.006, length, 9);
    const mouth = (length, gape, width, teeth) => {
      const revised = id !== 'ca-den-long', fang = id === 'ca-rang-nanh';
      // The upper and lower lips converge at the jaw hinge. The throat is
      // recessed behind both lips and remains visible from either side.
      grid(14, 5, (s, t) => {
        const a = (s - .5) * 2 * PI, lift = Math.sin(a), side = Math.cos(a);
        const x = -length * (.67 + .15 * lift + .20 * Math.abs(lift));
        return [x * (1 - t) + .15 * t, lift * gape * .80 * (1 - t) - .045,
          side * width * .75 * Math.pow(1 - t, .45)];
      }, 15);
      for (const dir of sides) {
        for (const side of sides) {
          tube([
            [-length * 0.80, dir * gape * 0.76 - 0.045, side * width * 0.50, 0.014, 0.020],
            [-length * 0.62, dir * gape * 0.68 - 0.047, side * width * 0.77, 0.018, 0.018],
            [-length * 0.20, dir * gape * 0.48 - 0.045, side * width * 0.82, 0.021, 0.017],
            revised ? [0.05, dir * gape * 0.20 - 0.043, side * width * 0.63, 0.018, 0.016]
              : [0.05, dir * gape * 0.25 - 0.045, side * width * 0.68, 0.023, 0.017],
            revised ? [0.18, dir * gape * 0.07 - 0.036, side * width * 0.22, 0.012, 0.011]
              : [0.20, dir * gape * 0.12 - 0.032, side * width * 0.12, 0.017, 0.014],
          ], 7);
          for (let i = 0; i < teeth; i++) {
            const t = i / Math.max(1, teeth - 1);
            tooth(-length * (0.65 - 0.73 * t), dir * gape * (0.65 - 0.38 * t) - 0.045,
              side * width * (0.65 + 0.19 * Math.sin(PI * t)), -dir, gape * (i === 1 ? (fang && dir < 0 ? 1.62 : revised ? 1.13 : .88) : (revised ? .59 - .26 * t : .43 - .18 * t)));
          }
        }
      }
    };

    switch (id) {
      case 'ca-mat-ong':
        for (const side of sides) {
          const z = side * .060;
          tube([[.147,.058,z,.018,.018],[.147,.124,z,.020,.022]], 8);
          oval(.147,.127,z,.022,.009,.023,8,6,10);
          oval(.147,.134,z,.011,.003,.012,10,4,8);
          oval(.044,.009,side * hw(.044)*.96,.009,.005,.003,10,4,8);
          tube([
            [.011,-.013,side*hw(.011)*.82,.003,.003],
            [.038,-.018,side*hw(.038)*.96,.004,.004],
            [.090,-.022,side*hw(.090)*.94,.002,.002]
          ], 10);
        }
        grid(18, 16, (s, t) => {
          const x = .024 + s * .34, arch = Math.sin(PI*s)**.69, angle = PI*t;
          return [x, .022 + .160*arch*Math.sin(angle), hw(x)*(1.12 + .12*arch)*Math.cos(angle)];
        }, 11);
        break;
      case 'ca-nham':
        oval(0.183, 0.064, 0, 0.172, 0.025, 0.080, 12, 16, 8);
        for (let k = 0; k < 11; k++) {
          const q = (k - 5) / 6.0, x = 0.183 + q * 0.156, span = 0.067 * Math.sqrt(1 - q * q);
          grid(6, 1, (s, t) => [x + 0.012 * (1 - (2*s - 1)**2) + t * 0.006,
            0.069 + 0.021 * Math.sqrt(Math.max(0, 1 - q*q - ((2*s - 1)*span/0.080)**2)), span * (2*s - 1)], 13);
        }
        break;
      case 'ca-rang-nanh':
        mouth(.103,.106,.101,5);
        for (const side of sides) {
          tube([
            [.055,.043,side*hw(.055)*.82,.009,.009],
            [.121,.112,side*hw(.121)*.70,.013,.010],
            [.218,.131,side*hw(.218)*.67,.014,.010],
            [.290,.104,side*hw(.290)*.72,.007,.006]
          ], 16);
          tube([
            [.126,-.051,side*hw(.126)*.98,.005,.005],
            [.228,-.020,side*hw(.228)*.99,.012,.009],
            [.315,.059,side*hw(.315)*.93,.010,.006]
          ], 16);
        }
        break;
      case 'ca-den-long':
        mouth(0.098, 0.083, 0.082, 5);
        break;
      case 'ca-rong-den':
        mouth(.122,.050,.050,4);
        tube([[0.09,-0.078,0,0.010,0.010],[0.047,-0.130,0,0.009,0.009],[-0.012,-0.178,0,0.007,0.007],[-0.085,-0.147,0,0.004,0.004]], 6);
        lamp(-0.085, -0.147, 0, 0.017);
        lamps(11, .34, .56, .83, .52, .005);
        break;
      case 'ca-mieng-tui':
        mouth(.25, .132, .141, 0);
        for (const side of sides) {
          tube([[-.185,-.133,side*.022,.012,.023],[-.156,-.154,side*.051,.020,.030],
            [-.109,-.166,side*.076,.030,.037],[-.052,-.157,side*.092,.038,.042],
            [.010,-.138,side*.086,.044,.045],[.073,-.103,side*.066,.045,.045],
            [.164,-.057,side*.040,.028,.029]], 8);
        }
        lamp(.987, -.098, -.054, .013);
        break;
      case 'ca-dai-bac':
        for (let i = 0; i < 7; i++) {
          const x = 0.075 + i * 0.016, length = 0.225 - 0.016 * i;
          cone(x, yT(x) * 0.88, 0, -0.32 + i * 0.077, 0.98, 0, 0.007, length, 14);
        }
        for (const side of sides) {
          cone(0.135, -yB(0.135) * 0.72, side * 0.013, 0.15, -1, side * 0.18, 0.008, 0.22, 14);
          oval(0.166, -0.252, side * 0.05, 0.010, 0.030, 0.008, 14, 8, 4);
        }
        break;
      case 'ca-riu':
        lamps(9, 0.24, 0.42, 0.90, 0.48, 0.015);
        break;
      case 'ca-den-sau':
        lamps(11, 0.20, 0.66, 0.76, 0.69, 0.013);
        lamps(5, 0.36, 0.40, 0.36, 0.96, 0.009);
        break;
      case 'ca-moi':
        for (const side of sides) for (let i = 0; i < 13; i++) {
          const x = 0.24 + i * 0.033;
          const y = -yB(x) * 0.995;
          grid(1, 1, (s, t) => [x + s * 0.037 + t * 0.009, y - 0.009 * t * (1 - s), side * (0.007 + t * 0.002)], 12);
        }
        break;
    }
  }

  TW.catchSpeciesDetails = details;
})();
