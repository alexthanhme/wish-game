// Low-poly details for the catch card. All parts use the existing body or fin batch.
(function () {
  const TW = window.TW;
  const PI = Math.PI;

  function details(id, { grid, solidGrid, cone, tube, oval, yT, yB, hw }) {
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

    // Tapered jaw meshes keep the body's painted eyes off the lips.
    const jaws = (fang) => {
      const reach = fang ? .068 : .105;
      const gape = fang ? .109 : .047;
      const width = fang ? .093 : .051;
      const center = fang ? -.036 : -.019;
      for (const dir of sides) {
        const tip = -reach * (dir > 0 ? .86 : 1);
        const hinge = fang ? .229 : .158;
        const jawX = s => tip + (hinge - tip)*s;
        const jawY = s => center + dir*gape*(1 - .88*s**1.05);
        const jawWidth = s => width*Math.sin(PI*(.04 + .91*s))**.74;
        solidGrid(15, 12, (s, t) => {
          const a = 2*PI*t;
          const depth = (fang ? .042 : .018)*Math.sin(PI*s)**.70;
          return [jawX(s), jawY(s) + depth*Math.sin(a), jawWidth(s)*Math.cos(a)];
        }, 16);
        for (const side of sides) for (let i = 0; i < 6; i++) {
          const s = .13 + i*.074;
          const longFang = fang && dir < 0 && i === 1;
          const length = longFang ? .208 : gape*((dir < 0 ? .44 : .35) - .035*i);
          const baseY = jawY(s) - dir*(fang ? .014 : .006);
          const baseZ = side*jawWidth(s)*.86;
          if (longFang) {
            solidGrid(10, 7, (u, v) => {
              const a = 2*PI*v, radius = .010*(1-u)**.81;
              return [jawX(s) + .042*u*u + radius*Math.cos(a),
                baseY + length*u, baseZ*(1 - .23*u) + radius*Math.sin(a)];
            }, 9);
          } else {
            cone(jawX(s),baseY,baseZ,.13,-dir,-side*.10,fang ? .005 : .0027,length,9);
          }
        }
      }
      solidGrid(12, 7, (s, t) => {
        const a = 2*PI*s;
        return [(fang ? -.010 : -.027) + (fang ? .22 : .17)*t,
          center + gape*.65*Math.sin(a)*(1 - .86*t), width*.70*Math.cos(a)*(1 - .84*t)];
      }, 15);
    };

    switch (id) {
      case 'ca-mat-ong':
        for (const side of sides) {
          const z = side*.048;
          solidGrid(6, 12, (s, t) => {
            const a = t*2*PI, r = .021 + .010*Math.sin(s*PI*.60);
            return [.156 + r*Math.cos(a), .042 + s*.064, z + r*Math.sin(a)];
          }, 10);
          solidGrid(8, 12, (s, t) => {
            const a = s*PI/2, b = t*2*PI;
            return [.156 + .033*Math.sin(a)*Math.cos(b),
              .105 + .031*Math.cos(a), z + .029*Math.sin(a)*Math.sin(b)];
          }, 17);
          oval(.044,.009,side * hw(.044)*.96,.009,.005,.003,10,4,8);
          tube([
            [.011,-.013,side*hw(.011)*.82,.003,.003],
            [.038,-.018,side*hw(.038)*.96,.004,.004],
            [.090,-.022,side*hw(.090)*.94,.002,.002]
          ], 10);
        }
        grid(18, 16, (s, t) => {
          const x = .024 + s * .34, arch = Math.sin(PI*s)**.69, angle = PI*t;
          return [x, .016 + .177*arch*Math.sin(angle), hw(x)*(1.12 + .12*arch)*Math.cos(angle)];
        }, 18);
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
        jaws(true);
        break;
      case 'ca-den-long':
        mouth(0.098, 0.083, 0.082, 5);
        break;
      case 'ca-rong-den': {
        const gape = .049, center = -.019;
        for (const dir of sides) {
          const tip = dir > 0 ? -.088 : -.099;
          const jawX = s => tip + (.175 - tip)*s;
          const jawY = s => center + dir*gape*(1 - .93*s);
          const jawWidth = s => .043*Math.sin(PI*(.025 + .76*s))**.78;
          solidGrid(15, 12, (s, t) => {
            const a = 2*PI*t;
            const depth = (.013 + .011*s)*Math.sin(PI*s)**.75;
            return [jawX(s), jawY(s) + depth*Math.sin(a), jawWidth(s)*Math.cos(a)];
          }, 19);
          for (const side of sides) for (let i = 0; i < 6; i++) {
            const s = .12 + i*.070;
            const length = (dir < 0 ? .042 : .038) * (1 - i*.095);
            cone(jawX(s), jawY(s) - dir*.006, side*jawWidth(s)*.90,
              .23, -dir, -side*.08, .0035, length, 9);
          }
        }
        solidGrid(12, 7, (s, t) => {
          const a = 2*PI*s;
          return [-.011 + .154*t, center + gape*.49*Math.sin(a)*(1 - .84*t),
            .025*Math.cos(a)*(1 - .76*t)];
        }, 15);
        tube([[0.09,-0.078,0,0.010,0.010],[0.047,-0.130,0,0.009,0.009],[-0.012,-0.178,0,0.007,0.007],[-0.085,-0.147,0,0.004,0.004]], 6);
        lamp(-0.085, -0.147, 0, 0.017);
        lamps(11, .34, .56, .83, .52, .005);
        break;
      }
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
