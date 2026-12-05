// Static art review. No chase rules or changes to the player's inventory.
(function () {
  'use strict';
  const TW = window.TW;
  if (TW.q.get('sharkdemo') !== '1') return;
  const S=TW.state, zone=Math.min(2,Math.max(0,TW.qf('zone',0)|0)), pieces=[];
  const rgb = hex => [1,3,5].map(i => Math.pow(parseInt(hex.slice(i,i+2),16)/255,2.2));
  let program, build, lathe, tube;

  // Sweep elliptical sections along a curved spine. Adjacent sections give
  // smooth normals at both shoulders of a fin and through the tail bend.
  function sweep(b, sections, axis, colors, sides=24) {
    const ring=(s,t)=>{
      const [x,y,z,w,h]=s, a=w*Math.cos(t), d=h*Math.sin(t);
      if(axis==='x') return [x,y+d,z+a];
      if(axis==='y') return [x+a,y,z+d];
      return [x+a,y+d,z];
    };
    const base=b.p.length/3;
    for(let i=0;i<sections.length;i++) for(let j=0;j<=sides;j++) {
      const t=2*Math.PI*j/sides, s=sections[i], p=ring(s,t);
      const prev=ring(sections[Math.max(0,i-1)],t), next=ring(sections[Math.min(sections.length-1,i+1)],t);
      const near=ring(s,t+.01), far=ring(s,t-.01);
      const [ax,ay,az]=next.map((v,k)=>v-prev[k]), [bx,by,bz]=near.map((v,k)=>v-far[k]);
      let nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx;
      const sign=nx*(p[0]-s[0])+ny*(p[1]-s[1])+nz*(p[2]-s[2])<0?-1:1;
      const len=(Math.hypot(nx,ny,nz)||1)*sign;
      b.v(...p,nx/len,ny/len,nz/len,typeof colors==='function'?colors(Math.sin(t),i):colors);
      if(i&&j){const end=base+i*(sides+1)+j;b.idx.push(end-sides-2,end-sides-1,end,end-sides-2,end,end-1);}
    }
  }

  function pebble(b,x,y,z,w,h,d,col,rough=0) {
    const sections=[];
    for(let i=0;i<=10;i++) {
      const t=Math.PI*i/10, r=Math.max(.002,Math.sin(t))*(1+rough*Math.sin(t*4+.6));
      sections.push([x+rough*.36*Math.cos(t),y-h*Math.cos(t),z,w*r,d*r]);
    }
    sweep(b,sections,'y',col,16);
  }
  function shark(b) {
    const dorsal = rgb('#3b4a4f'), mid = rgb('#5d6c70'), belly = rgb('#e8ecea'), tip = rgb('#283337'), gillCol = rgb('#0b161f');
    const blend = (a, c, t) => a.map((v, k) => v + (c[k] - v) * Math.max(0, Math.min(1, t)));
    // Lưng xám xanh đậm, chuyển mượt sang mép bụng trắng sáng dọc hai bên hông để đọc rõ từ trên cao
    const bodyTone = (st) => {
      if (st > 0.35) return blend(mid, dorsal, (st - 0.35) / 0.65);
      if (st > -0.10) return blend(belly, mid, (st + 0.10) / 0.45);
      return belly;
    };
    sweep(b, [
      [-.46,.02,-2.15,.045,.085],[-.36,.07,-1.88,.14,.19],[-.17,.11,-1.52,.22,.25],
      [-.05,.18,-1.02,.36,.35],[.01,.21,-.44,.52,.45],[.03,.21,.16,.58,.49],
      [.02,.18,.70,.55,.42],[0,.15,1.08,.46,.31],[0,.12,1.40,.30,.18],[0,.11,1.56,.08,.07],[0,.10,1.60,.008,.012]
    ], 'z', bodyTone, 32);
    for (const s of [-1, 1]) {
      // Vây ngực có khối (mặt cắt dày dạng cánh thủy động, mép sau sẫm)
      const finTone = (st, i) => i >= 3 ? tip : (st > 0 ? dorsal : mid);
      sweep(b, [
        [s*.34,.18,.18,.56,.19],[s*.58,.19,-.02,.47,.16],[s*.85,.13,-.30,.35,.12],
        [s*1.12,.06,-.60,.20,.075],[s*1.26,.02,-.76,.022,.020]
      ], 'x', finTone, 20);
      // Vây bụng có khối
      sweep(b, [
        [s*.18,.07,-1.08,.26,.085],[s*.38,.05,-1.24,.19,.065],[s*.56,.02,-1.46,.022,.018]
      ], 'x', mid, 14);
      // Mắt cá mập rõ nét: hốc mắt đậm + viền sáng mảnh + nhãn cầu đen bóng
      pebble(b, s*.415, .36, .98, .088, .052, .112, rgb('#182b36'));
      pebble(b, s*.445, .395, 1.00, .058, .042, .064, rgb('#070b10'));
      pebble(b, s*.468, .418, 1.018, .016, .014, .018, rgb('#d9e9ee'));
      // 5 khe mang rõ ràng dọc hai bên sau đầu (khe sâu tối + gờ mang sáng nhẹ)
      for (let i = 0; i < 5; i++) {
        const z = .70 - i * .092;
        const xTop = s * (.455 + i * .014), xBot = s * (.555 + i * .006);
        tube(b, [xTop, .42, z], [xBot, .20, z - .065], .030, .020, gillCol, 7);
        tube(b, [xTop * .985, .425, z + .024], [xBot * .99, .21, z - .040], .012, .009, mid, 5);
      }
    }
    // Vây lưng cao uốn cong có khối dày dặn
    sweep(b, [
      [0,.46,-.12,.22,.60],[-.02,.70,-.12,.18,.48],[-.08,.98,-.28,.13,.32],
      [-.16,1.22,-.50,.082,.18],[-.23,1.38,-.66,.020,.028]
    ], 'y', (_, i) => i >= 3 ? tip : dorsal, 20);
    // Đuôi bán nguyệt có khối dày
    sweep(b, [
      [-.02,-.38,-2.50,.024,.042],[-.24,-.20,-2.22,.095,.22],[-.43,.08,-2.01,.135,.29],
      [-.59,.33,-2.18,.125,.30],[-.79,.56,-2.42,.092,.24],[-1.10,.78,-2.62,.022,.034]
    ], 'y', (_, i) => i >= 4 ? tip : dorsal, 20);
  }
  const stone = rgb('#8a7a69'), stoneWarm = rgb('#9c8b78'), stoneDark = rgb('#5d5146'), moss = rgb('#5c5e44'), bark = rgb('#b27b4b'), rope = rgb('#c8a872');
  // Khối đá gãy góc cạnh tự nhiên, chân thoải chìm dần xuống nước
  function crag(b, cx, cy, cz, rx, ry, rz, col, seed, sides = 7) {
    // v6: nhiều tầng hơn, chân không loe ra ngoài khối (hết tam giác đen lòi dưới nước), đỉnh khép kín
    const tiers = [
      [-0.26, 1.00], [-0.14, 1.03], [-0.03, 1.03], [0.06, 1.00], [0.15, 0.96], [0.24, 0.91], [0.33, 0.85],
      [0.42, 0.78], [0.51, 0.70], [0.60, 0.61], [0.68, 0.52], [0.76, 0.42], [0.83, 0.31], [0.89, 0.20],
      [0.94, 0.10], [0.985, 0.004]
    ];
    const start = b.p.length / 3;
    const sections = tiers.map(([ty, sc], i) => {
      const driftX = (i > 3 ? 0.12 * Math.sin(seed + i * 0.9) : 0) * rx;
      const driftZ = (i > 3 ? 0.12 * Math.cos(seed * 1.3 + i * 0.8) : 0) * rz;
      return [cx + driftX, cy + ty * ry, cz + driftZ, rx * sc, rz * sc];
    });
    sweep(b, sections, 'y', (_, i) => i >= 3 ? col : stoneDark, sides * 3);
    for (let i = start; i < b.p.length / 3; i++) {
      const dx = b.p[3 * i] - cx, dy = b.p[3 * i + 1] - cy, dz = b.p[3 * i + 2] - cz;
      const a = Math.atan2(dz, dx);
      const chip = 1 + (0.20 * Math.sin(3 * a + seed) + 0.13 * Math.cos(4 * a - seed * 1.7) + 0.07 * Math.sin(7 * a + seed * 0.5)) * Math.min(1, Math.max(0.55, 0.75 + dy / ry));
      b.p[3 * i] = cx + dx * chip;
      b.p[3 * i + 2] = cz + dz * chip;
      b.p[3 * i + 1] = cy + dy + 0.09 * ry * Math.sin(2 * a + seed) * Math.min(1, Math.hypot(dx, dz) / (Math.max(rx, rz) || 1));
      // v5: nhiễu 3D nhiều tầng -> mặt gãy, gờ, hốc thay vì khối trơn
      const px = b.p[3 * i], py = b.p[3 * i + 1], pz = b.p[3 * i + 2];
      const n1 = Math.sin(px * 7.1 + seed) * Math.sin(pz * 6.3 - seed * 0.7) * Math.sin(py * 5.7 + 1.3);
      const n2 = Math.sin(px * 17.3 - pz * 13.1 + seed * 2.1) * Math.sin(py * 15.7 + px * 4.0);
      const n3 = Math.sin(px * 31.0 + pz * 7.0 - seed) * Math.sin(pz * 29.0 - py * 11.0 + seed * 1.3);
      const sub = Math.min(1, Math.max(0, (dy / ry + 0.10) * 4)); // dưới nước giữ gọn trong khối
      const k = 1 + (0.10 * n1 + 0.055 * n2 + 0.022 * n3) * (0.35 + 0.65 * sub), top = Math.max(0, dy / ry);
      b.p[3 * i] = cx + (px - cx) * k; b.p[3 * i + 2] = cz + (pz - cz) * k;
      b.p[3 * i + 1] = py + ry * (0.05 * n1 + 0.035 * n2 + 0.015 * n3) * top - ry * 0.10 * Math.max(0, Math.sin(a * 2 + seed * 3)) * top * top;
    }
  }
  function rock(b) {
    crag(b, -0.04, 0.02, 0.02, 0.82, 0.72, 0.64, stone, 0.7, 7);
    crag(b, 0.44, -0.04, 0.24, 0.52, 0.48, 0.44, stoneWarm, 2.3, 6);
    crag(b, -0.50, -0.06, -0.26, 0.54, 0.44, 0.40, stoneDark, 4.1, 6);
    crag(b, 0.34, -0.08, -0.36, 0.44, 0.34, 0.42, stone, 5.5, 6);
  }
  function reef(b) {
    pebble(b,0,.04,0,.47,.16,.38,rgb('#5f5550'),.15);
    for(let i=0;i<9;i++){
      const a=i*2.39,r=.27+.09*(i%3),h=.10+.035*(i%4);
      pebble(b,r*Math.cos(a),.11,r*Math.sin(a),h,h,h*.8,i%2?rgb('#8d6e62'):rgb('#74594f'),.12);
    }
    // v6: san hô nhánh hữu cơ: gốc dày thuôn dần về ngọn, cong mềm, chia nhánh không đều; màu trầm
    const hues=['#9c5b4d','#9b744f','#755d76'].map(rgb);
    let seed=1234+pieces.length*7919;
    const rnd=()=>{seed=(seed*16807+11)%2147483647;return (seed%10000)/10000;};
    const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
    const grow=(p,dir,len,r,depth,c)=>{
      const n=3, bend=[(rnd()-.5)*.9,(rnd()-.2)*.5,(rnd()-.5)*.9];
      let q=p, d=dir, rr=r;
      for(let k=0;k<n;k++){
        d=norm(d.map((v,j)=>v+bend[j]*.38+(j===1?.10:0)));
        const last=!depth&&k===n-1, r1=last?rr*.30:rr*(depth?0.80:0.66), nq=q.map((v,j)=>v+d[j]*len/n);
        tube(b,q,nq,rr,r1,last?c.map(v=>Math.min(1,v*1.30+.02)):c,6); q=nq; rr=r1;
        if(depth>0 && k===1 && rnd()<.55){
          const side=norm([d[0]+(rnd()-.5)*1.6,d[1]+.25,d[2]+(rnd()-.5)*1.6]);
          grow(q,side,len*.55,rr*.78,depth-1,c);
        }
      }
      if(depth>0){
        const kids=rnd()<.35?1:2;
        for(let i=0;i<kids;i++){
          const sp=(i?1:-1)*(.55+.4*rnd());
          const kd=norm([d[0]+sp*d[2]+(rnd()-.5)*.4,d[1]+.15,d[2]-sp*d[0]+(rnd()-.5)*.4]);
          grow(q,kd,len*(.62+.18*rnd()),rr*.92,depth-1,c);
        }
      }
    };
    for(let i=0;i<6;i++){
      const t=i*2.4+.75*rnd(), c=hues[i%3], dx=Math.cos(t), dz=Math.sin(t);
      const root=[dx*.14,.10,dz*.14];
      pebble(b,...root,.085,.05,.085,c);
      grow(root,norm([dx*.82,1,dz*.82]),.31+.17*rnd(),.071+.012*(i%2),2,c);
    }
  }
  function wreck(b) {
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.26, len=.69+.16*Math.sin(i*4);
      sweep(b,[[x-.15,.16,-len,.08,.038],[x-.11,.16,-len+.09,.136,.075],
        [x+.11,.18,len-.12,.131,.075],[x+.15,.19,len,.082,.035]],'z',i%2?bark:rgb('#d6a571'),8);
    }
    for(const z of [-.48,-.03,.38]) {
      tube(b,[-.59,.26,z+.09],[.58,.26,z-.12],.045,.043,rgb('#835335'),8);
      for(const x of [-.39,.36])pebble(b,x,.30,z-x*.18,.028,.016,.028,rgb('#4a5b58'));
    }
    // Jagged gunwale still attached to two planks.
    sweep(b,[[.52,.22,-.71,.05,.038],[.50,.23,-.63,.09,.10],[.49,.28,.34,.09,.14],
      [.48,.34,.57,.05,.12],[.47,.42,.70,.015,.027]],'z',rgb('#96643e'),8);
    tube(b,[-.31,.23,.44],[-.53,.39,1.08],.062,.006,bark,7);
    for(const z of [-.54,.12,.52]) {
      tube(b,[-.35,.22,z],[-.58,.44,z+.08],.046,.036,rgb('#5c391f'),7);
      tube(b,[-.58,.44,z+.08],[-.62,.54,z+.09],.036,.008,bark,6);
    }
  }
  function barrel(b) {
    const start=b.p.length;
    const profile=[[.01,-.46],[.30,-.46],[.34,-.42],[.39,-.21],[.41,0],[.39,.22],[.34,.43],[.30,.46],[.01,.46]];
    lathe(b,profile,0,.22,0,(_,s)=>s%4===0?rgb('#a46d43'):bark,24);
    for(const y of [.01,.43])lathe(b,[[.388,-.04],[.405,-.025],[.405,.024],[.388,.04]],0,y,0,rgb('#304451'),24);
    pebble(b,.13,.69,.02,.055,.018,.055,rope);
    // Lay the keg on its side so the hoops read from a bird's-eye view.
    const a=.95,c=Math.cos(a),s=Math.sin(a);
    for(let j=start;j<b.p.length;j+=3){
      const y=b.p[j+1]-.22,z=b.p[j+2],ny=b.n[j+1],nz=b.n[j+2];
      b.p[j+1]=.22+y*c-z*s;b.p[j+2]=y*s+z*c;
      b.n[j+1]=ny*c-nz*s;b.n[j+2]=ny*s+nz*c;
    }
  }
  function buoy(b) {
    const red=rgb('#e15e48'), cream=rgb('#ffdd9a');
    lathe(b,[[.015,-.12],[.25,-.06],[.36,.06],[.38,.19],[.34,.30],[.23,.40],[.13,.46]],0,0,0,(i)=>i===3?cream:red,24);
    tube(b,[0,.40,0],[0,1.04,.03],.034,.024,rope,9);
    sweep(b,[[0,.93,0,.15,.10],[.22,.90,.012,.12,.084],[.46,.88,-.03,.009,.012]],'x',cream,10);
  }
  function net(b) {
    const cane=rgb('#bca26b'), float=rgb('#dc8055');
    for(const x of [-1.05,0,1.05]) {
      tube(b,[x,-.28,0],[x+.10,.92,.10],.058,.046,cane,10);
      for(const y of [.22,.63])tube(b,[x+.04,y,.04],[x+.05,y+.035,.05],.059,.059,rope,8);
    }
    const pt=(u,v)=>[-1.05+2.1*u,.22+.48*v-.12*Math.sin(Math.PI*u),.07+.04*Math.sin(Math.PI*u)];
    for(let i=0;i<8;i++){
      const u=i/8, v=(i+1)/8;
      tube(b,pt(u,1),pt(v,1),.022,.022,rope,7);
      tube(b,pt(u,.12),pt(v,1),.011,.011,rope,6);tube(b,pt(u,1),pt(v,.12),.011,.011,rope,6);
      if(i%2===0)pebble(b,...pt(u,1),.08,.062,.07,float);
    }
  }
  function shadow(b, w, d) {
    const ox = -0.10, oz = 0.08;
    const center = b.v(ox, .024, oz, 0, 1, 0, [.003, .024, .034], .82);
    for (let j = 0; j <= 36; j++) {
      const a = j * Math.PI / 18;
      const iMid = b.v(ox + w * 0.56 * Math.cos(a), .020, oz + d * 0.56 * Math.sin(a), 0, 1, 0, [.003, .026, .036], .42);
      const iOut = b.v(ox + w * Math.cos(a), .012, oz + d * Math.sin(a), 0, 1, 0, [.004, .028, .040], .001);
      if (j) {
        const pMid = iMid - 2, pOut = iOut - 2;
        b.idx.push(center, pMid, iMid, pMid, pOut, iOut, pMid, iOut, iMid);
      }
    }
  }
  // Dải bọt liền mềm (triangle strip 3 điểm ngang: mép trái 0 -> tâm -> mép phải 0)
  function wakeRibbon(b, pts, w0, w1, peakA, cy = .050) {
    const rows = [];
    for (let i = 0; i < pts.length; i++) {
      const u = i / (pts.length - 1);
      const p = pts[i], p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
      let tx = p1[0] - p0[0], tz = p1[1] - p0[1];
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const nx = -tz, nz = tx;
      const hw = 0.5 * (w0 + (w1 - w0) * Math.pow(u, 0.85));
      const fade = Math.sin(Math.min(1, u * 5.0) * Math.PI * 0.5) * Math.pow(1 - u, 1.25);
      const a = Math.max(0.004, peakA * fade);
      const cEdge = [.32, .58, .62], cCore = [.84, .92, .90];
      const l = b.v(p[0] - nx * hw, cy, p[1] - nz * hw, 0, 1, 0, cEdge, 0.002);
      const m = b.v(p[0], cy + .004, p[1], 0, 1, 0, cCore, a);
      const r = b.v(p[0] + nx * hw, cy, p[1] + nz * hw, 0, 1, 0, cEdge, 0.002);
      rows.push([l, m, r]);
      if (i) {
        const pr = rows[i - 1];
        b.idx.push(pr[0], l, pr[1], pr[1], l, m, pr[1], m, pr[2], pr[2], m, r);
      }
    }
  }
  // Vòng bọt tiếp xúc liền mạch quanh chân vật cản (không chấm rời)
  function waterCollar(b, rx, rz, bandW, peakA) {
    const N = 36, cy = .044, rows = [];
    const cEdge = [.10, .20, .23], cCore = [.62, .70, .70];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const wob = 1 + 0.09 * Math.sin(3 * a + 0.5) + 0.05 * Math.cos(5 * a - 0.8);
      const ca = Math.cos(a), sa = Math.sin(a);
      const rIn = 1.0 - bandW * 0.45, rMid = 1.0, rOut = 1.0 + bandW * 0.85;
      const v0 = b.v(rx * wob * rIn * ca, cy, rz * wob * rIn * sa, 0, 1, 0, cEdge, 0.002);
      const v1 = b.v(rx * wob * rMid * ca, cy + .003, rz * wob * rMid * sa, 0, 1, 0, cCore, peakA);
      const v2 = b.v(rx * wob * rOut * ca, cy, rz * wob * rOut * sa, 0, 1, 0, cEdge, 0.002);
      rows.push([v0, v1, v2]);
      if (i) {
        const pr = rows[i - 1];
        b.idx.push(pr[0], v0, pr[1], pr[1], v0, v1, pr[1], v1, pr[2], pr[2], v1, v2);
      }
    }
  }
  function place(fn, x, z, scale = 1, angle = 0) {
    const b = build(), isShark = fn === shark;
    const sw = isShark ? 1.55 : fn === barrel ? 0.82 : fn === reef ? 0.96 : fn === buoy ? 0.72 : 1.24;
    const sd = isShark ? 2.95 : fn === barrel ? 0.82 : fn === reef ? 0.92 : fn === buoy ? 0.72 : 1.14;
    if (fn !== rock) shadow(b, sw, sd); // v6: đá nhô khỏi nước không cần đĩa bóng (gây tam giác đen lòi ra)
    if (isShark) {
      // Dải bọt S liền mềm sau đuôi cá mập + hai vệt rẽ nước mảnh hai bên
      const centerPts = [], leftPts = [], rightPts = [];
      for (let i = 0; i <= 18; i++) {
        const u = i / 18;
        const zz = -1.75 - u * 2.15;
        const cx = -0.34 - 0.24 * u + 0.16 * Math.sin(u * 4.2 + 0.4);
        centerPts.push([cx, zz]);
        leftPts.push([cx - (0.24 + 0.34 * u), zz + 0.45]);
        rightPts.push([cx + (0.24 + 0.34 * u), zz + 0.45]);
      }
      wakeRibbon(b, centerPts, 0.26, 0.78, 0.56);
      // bọt mềm rẽ ra hai bên chân vây lưng
      wakeRibbon(b, [[.0,.22],[-.02,.0],[-.05,-.25],[-.09,-.50],[-.14,-.78]], 0.46, 0.22, 0.34, .675);
      wakeRibbon(b, leftPts, 0.14, 0.38, 0.28);
      wakeRibbon(b, rightPts, 0.14, 0.38, 0.28);
    } else {
      const rx = fn === barrel ? 0.50 : fn === reef ? 0.62 : fn === buoy ? 0.44 : fn === net ? 1.12 : 0.88;
      const rz = fn === barrel ? 0.48 : fn === reef ? 0.58 : fn === buoy ? 0.44 : fn === net ? 0.42 : 0.76;
      waterCollar(b, rx, rz, 0.10, 0.55);
    }
    fn(b); pieces.push({ mesh: b.mesh(), x, z, scale, angle, isShark, material: [rock, reef, wreck, barrel].indexOf(fn) + 1 });
  }
  function init(builder,latheFn,tubeFn) {
    build=builder;lathe=latheFn;tube=tubeFn;
    document.getElementById('tw-ui').hidden=true;
    program=TW.glx.program(`
#include <env>
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=3) in vec4 color;
uniform vec4 place;uniform vec2 turn;out vec3 N;out vec4 C;out vec3 P;out vec3 localP;
vec3 spin(vec3 v){return vec3(v.x*turn.x-v.z*turn.y,v.y,v.z*turn.x+v.x*turn.y);}
void main(){N=spin(n);C=color;localP=p;P=place.xyz+place.w*spin(p);gl_Position=uViewProj*vec4(P,1.);}`,`
#include <env>
in vec3 N;in vec4 C;in vec3 P;in vec3 localP;uniform float uSkin;uniform float uKind;uniform vec4 place;out vec4 o;
void main(){vec3 n=normalize(N),v=normalize(uCamPos.xyz-P);
vec3 l=normalize(mix(uMoonDir.xyz,uSunDir.xyz,smoothstep(.1,.7,uDawn)));
vec3 h=normalize(l+v);
float height=(P.y-place.y)/place.w;
float wrap=max(dot(n,normalize(l+vec3(-.55,.24,.16))),0.);
vec3 fill=mix(vec3(.045,.065,.085),vec3(.18,.20,.22),.5+.5*n.y);
vec3 base=C.rgb;
float strata=sin(localP.x*15.+localP.z*11.+sin(localP.z*9.)+localP.y*24.);
float mossPatch=sin(localP.x*5.2+1.4)*cos(localP.z*4.8-0.9);
if(uKind==1. && C.a==0.){
  // Đá mặt gãy sắc cạnh màu xám nâu ấm, rêu ít và trầm trên mặt phẳng cao
  n=normalize(mix(n,faceforward(normalize(cross(dFdx(P),dFdy(P))),-v,n),.84));
  float mossMask=smoothstep(.46,.72,height)*smoothstep(.60,.86,n.y)*smoothstep(.15,.65,mossPatch);
  // v5: xám nâu ấm; mặt gãy hướng sáng/khuất tách bạch; vệt sẫm ướt sát nước; vài mảng hà sáng và rêu trầm
  float facing=max(dot(n,l),0.);
  vec3 q3=localP*vec3(7.,9.,7.);
  float rn=.5+.25*sin(q3.x+1.7*sin(q3.z*.8))*sin(q3.z*1.1+q3.y*.6)+.25*sin(q3.x*2.3-q3.y*1.9+q3.z*1.7)*sin(q3.z*2.9+q3.x*.7);
  // v6: xám nâu ấm, vân mịn liền (không ô vuông); dải ướt sẫm + rêu tảo sát mép nước; hà nhỏ thưa
  float fine=.5+.5*sin(localP.x*23.+sin(localP.z*17.)*1.3)*sin(localP.z*21.-localP.y*13.+sin(localP.x*9.));
  vec3 warmRock=mix(vec3(.21,.165,.125),vec3(.42,.34,.255),rn)*(.86+.20*fine);
  warmRock=mix(warmRock,warmRock*vec3(1.06,.97,.88),.5+.5*sin(localP.y*14.+localP.x*3.));
  float wetBand=1.-smoothstep(.03,.22,height);
  warmRock*=1.-.58*wetBand;
  float algae=smoothstep(.02,.08,height)*(1.-smoothstep(.15,.30,height))*smoothstep(-.4,.5,mossPatch+.3*sin(localP.x*13.+localP.z*11.));
  warmRock=mix(warmRock,vec3(.075,.095,.045),algae*.70);
  float bn=sin(dot(localP,vec3(61.,23.,57.))+3.*sin(localP.z*19.+localP.x*7.))*sin(dot(localP,vec3(-29.,47.,53.))+2.*sin(localP.x*17.-localP.y*9.));
  float barn=smoothstep(.90,.98,bn)*smoothstep(.0,.05,height)*(1.-smoothstep(.12,.26,height));
  warmRock=mix(warmRock,vec3(.50,.47,.41),barn*.55);
  base=mix(warmRock,vec3(.12,.15,.065),mossMask*.60);
}
if((uKind==3. || uKind==4.) && C.r>C.b){
  base*=.64+.36*smoothstep(-.7,.65,sin(localP.x*81.+sin(localP.z*5.)*2.));
}
vec3 col=base*(fill+wrap*vec3(.56,.52,.46))*(.44+.56*smoothstep(-.12,.26,height));
if(uKind==1. && C.a==0.){
  // đá: sáng chính mạnh, bù sáng yếu -> mặt gãy đọc rõ
  float key=max(dot(n,l),0.);
  col=base*(fill*.35+vec3(1.,.86,.70)*key*.55+vec3(.05,.06,.07)*max(n.y,0.))*(.40+.60*smoothstep(-.12,.26,height));
}
if(uKind==2. && C.a==0.){
  // san hô: đầu nhánh sáng hơn, gốc tối
  col*=.70+.50*smoothstep(.15,.75,height);
  col=mix(vec3(dot(col,vec3(.3,.55,.15))),col,.55)*vec3(1.,.96,.94);
  // v6: đêm thì san hô trầm xuống
  float tips = smoothstep(.26,.76,height);
  col = col*mix(.76,1.,smoothstep(.15,.65,uDawn)) +
    base*vec3(.28,.25,.23)*tips*(.30 + .70*max(n.y,0.));
}
if(uSkin>.5 && C.a==0.){
  // Cá mập: lưng xám xanh, mép bụng trắng sáng dọc sườn, da ướt bắt sáng khối
  float dorsal=smoothstep(.14,.58,localP.y);
  float grain=sin(localP.z*12.+localP.x*19.)*sin(localP.y*21.-localP.z*8.);
  col*=mix(vec3(1.),vec3(.90,.94,.95),dorsal)*(.97+.03*grain);
  // Mép bụng trắng hiện rõ dọc hai hông khi nhìn từ trên xuống
  float flankWhite=smoothstep(.42,.82,abs(n.x))*(1.-smoothstep(.16,.44,height))*smoothstep(.04,.22,C.r+C.g);
  col=mix(col,vec3(.78,.84,.85)*(fill+wrap*vec3(.56,.52,.48)),flankWhite*.78);
  float rim=pow(1.-max(0.,dot(n,v)),2.8);
  float wet=1.-smoothstep(.05,.65,height);
  col+=vec3(.18,.24,.27)*(pow(max(dot(n,h),0.),52.)*(.45+.55*wet)+rim*.22);
}
col *= mix(uKind==1.?vec3(.60,.68,.80):vec3(.50,.66,.84),vec3(1.),smoothstep(.05,.55,uDawn));
float alpha=C.a==0.?1.:C.a;
if(C.a>0. && C.g>.32){
  // Bọt liền mềm cuộn sóng liên tục (không chấm rời)
  float f1=sin(localP.x*9.5+localP.z*6.5+uTime*2.1)*cos(localP.z*11.0-localP.x*7.2-uTime*1.6);
  float f2=sin(localP.x*19.0-localP.z*14.0+uTime*3.0);
  float froth=0.68+0.22*f1+0.10*f2;
  col=mix(vec3(.08,.17,.20),vec3(.80,.86,.85),smoothstep(.06,.52,alpha*froth));
  if(uSkin<.5){
    // vòng bọt quanh chân vật cản: mỏng, đứt đoạn, không thành nét viền đều
    float ang=atan(localP.z,localP.x);
    float brk=smoothstep(.45,.75,.5+.5*sin(ang*9.+sin(ang*4.+uTime*.6)*1.6+uTime*.35))*(.55+.45*sin(ang*23.-uTime*1.1));
    alpha*=max(brk,0.);
  }
  alpha=clamp(alpha*froth*(uSkin>.5?1.08:.95),0.,0.85);
} else if(C.a>0.){
  col=vec3(.002,.010,.016);
} else {
  // Phần chìm mờ & vệt ướt chân vật cản
  float wet=1.-smoothstep(-.02,.15,height);
  col*=1.-.42*wet;
  // phần chìm: tối và lẫn vào màu nước rồi mờ hẳn (không thành dải xanh nhạt)
  col=mix(col,vec3(.010,.040,.060),.82*(1.-smoothstep(-.26,.06,height)));
  alpha=mix(0.,1.,smoothstep(uKind==1.?-.06:-.30,uKind==1.?.05:.06,height));
}
o=vec4(col,alpha);}`,'shark-review');
    place(shark,0,-2.98,.98,-.15);
    place(rock,2.50,6.3,zone?1.18:1,-.7);
    place(reef,-1.40,7.65,1.12,.45);
    place(wreck,1.99,.99,.91,.92);
    if(zone===0){place(net,-1.89,4.63,.88,.34);place(buoy,2.54,3.43,.89);place(rock,-2.71,-.52,.86);}
    else {place(barrel,1.29,3.76,.96);place(rock,-2.64,3.06,1.12);place(reef,-2.73,-.72,1.02);}
  }
  function camera(){
    const b=S.boat,c=S.cam;
    c.pos[0]=b.x;c.pos[1]=b.y+17;c.pos[2]=b.z-2.8;
    c.target[0]=b.x;c.target[1]=b.y;c.target[2]=b.z+1.3; c.fov=51;
  }
  function draw(){
    const gl=TW.gl,b=S.boat;
    gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    program.use();
    for(const p of pieces){
      const x=b.x+p.x,z=b.z+p.z,y=TW.env.seaHeight(x,z);
      program.set1f('uKind',p.material).set1f('uSkin',p.isShark?1:0).set4f('place',x,y+.06,z,p.scale).set2f('turn',Math.cos(p.angle),Math.sin(p.angle));
      p.mesh.draw();
    }
  }
  TW.sharkScene={init,camera,draw};
})();
