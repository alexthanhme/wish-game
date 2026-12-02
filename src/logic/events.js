(function () {
  TW.data ||= {};
  // A small playable catalogue until the story pack replaces it.
  TW.data.events ||= [
    {id:'gio-ma',cond:{dayMin:3},weight:1,text:'“Mai giỗ má, nhớ để dành 10 xu mua lễ.”',choices:[
      {label:{vi:'Mua lễ · 10 xu',en:'Buy an offering · 10 coins'},coin:-10,love:5,flag:'le',reply:{vi:'Má sẽ vui lắm.',en:'Mother would be pleased.'}},
      {label:{vi:'Xin khất lễ',en:'Postpone the offering'},love:-5,reply:{vi:'Nhã cất chiếc đĩa trống.',en:'Nhã puts the empty plate away.'}}]},
    {id:'bep',cond:{dayMin:4,houseMin:1},weight:1,text:{vi:'Bếp dột rồi, ông ơi.',en:'The kitchen roof is leaking.'},choices:[
      {label:{vi:'Sửa bếp',en:'Fix the roof'},love:2,reply:{vi:'Bếp ấm lại rồi.',en:'The kitchen is warm again.'}},
      {label:{vi:'Để mai',en:'Leave it until tomorrow'},love:-2,reply:{vi:'Nhã lấy thau hứng nước.',en:'Nhã puts out a bucket.'}}]}
  ];
  TW.data.endings ||= {
    'Chiếc ghế trống':{title:'Chiếc ghế trống',text:'Nhã đã đi. Ông Tư về tới bếp, trên ghế chỉ còn chiếc khăn cũ.',win:false},
    'Duyên mới bên bến nước':{title:'Duyên mới bên bến nước',text:'Thắng! Cá vàng quẫy đuôi. Bên bến, người vợ mới chìa tay đón ông Tư. Ông Tư có một người vợ mới hiền lành, tử tế, sống hạnh phúc trọn đời bên ông.',win:true},
    'Lời ước lọt tai Nhã':{title:'Lời ước lọt tai Nhã',text:{vi:'Nhã nghe trọn lời ước. Chị đặt nhẫn cưới xuống bàn rồi bước ra bến.',en:'Nhã heard the wish. She leaves her wedding ring on the table and walks to the pier.'},win:false}
  };
  function eligible(event, h) {
    const c = event.cond || {};
    return h.house <= (c.houseMax ?? Infinity) && h.day <= (c.dayMax ?? Infinity) && h.house >= (c.houseMin ?? 0) && h.day >= (c.dayMin ?? 1) &&
      h.love >= (c.loveMin ?? 0) && h.love <= (c.loveMax ?? 100) &&
      (!c.flag || !!(h.flags && h.flags[c.flag])) &&
      (!(event.tag==='xui' || event.group==='xui') || h.day - (h.seen[event.id] ?? -Infinity) >= 3) && event.weight > 0;
  }
  function draw(h, coins, random = Math.random) {
    const candidates = (TW.data?.events || []).filter(event => eligible(event, h) &&
      event.choices.some(choice => coins + (choice.coin || 0) >= 0));
    const oldest = Math.min(...candidates.map(e => h.seen[e.id] ?? -Infinity));
    const pool = candidates.filter(e => (h.seen[e.id] ?? -Infinity) === oldest);
    let roll = random() * pool.reduce((sum, event) => sum + event.weight, 0);
    for (const event of pool) {
      roll -= event.weight;
      if (roll < 0) { h.pendingEvent = event.id; h.seen[event.id] = h.day; return; }
    }
  }
  function pending(h) { return TW.data?.events?.find(e => e.id === h.pendingEvent); }
  CV.logic.events = { draw, pending };
})();
