// Gắn trước src/wish/story.js trong tools/files.json. TW.arcNhaOm dùng dữ liệu
// family đã lưu. home.js vẫn sở hữu persist, giới hạn tình cảm và kết thúc ván.
//
// home.js: gọi prepare(h) khi tải ván và sau mỗi lần h.day đổi, trước khi
// ra biển. Persist nếu trả true. Từ ngày 10 mới bốc mạch để gieo dấu hiệu.
// Khi draw() ở nhà, sau nhánh ending và trước mọi thao tác bán/nấu/ra khơi,
// vẽ notice(h) nếu có và gọi render(p,{parent:content,node,button,feelings,
// finish,commit}). Nếu trả true thì return. Đặt hai dòng này TRƯỚC cả nhánh
// storyPending. Khi ở bến, hiện farewell(h) cạnh nút ra khơi từ ngày 15.
// story.js: hiện mealHint(h) như lời thoại bổ sung ở bữa tối, kể cả khi
// chapter chọn cảnh khác 'meal'. Không lưu chuỗi đã dịch vào save.
// home.js: ở endingData(id) xét arc.endings[id] trước các kết cục cũ.
// Chỉ gọi deadline(h) sau bữa cuối ngày 21 hoặc sau khi buộc cập bến cuối
// ván trong calendar, thay cho storyPending='final'. Giữ thứ tự kiểm giỏ
// trước deadline và trước trừ cá bữa tối. Không gọi deadline lúc sáng ngày 21.
// Nếu đang ở save cũ có storyPending='final', render xử lý luôn ở bữa cuối.
// Ảnh tùy chọn: gắn URL vào art theo id cảnh, tải ngầm bằng TW.art khi rảnh.
(function () {
  'use strict';
  const arcs = [
    { id: 'nha-om', enabled: true }, { id: 'cong-ca', enabled: false },
    { id: 'le-dinh', enabled: false }, { id: 'loi-hua', enabled: false }
  ];
  const lastKey = 'wish.last-legend-arc';
  const pair = (vi, en) => ({ vi, en });
  const line = words => words[CV.i18n.lang()] || words.vi;
  const art = { doctor: '', medicine: '', reunion: '', missed: '', farewell: '' };
  const endings = {
    'nha-om-reunion': {
      title: pair('Hai đôi đũa', 'Two pairs of chopsticks'), win: true, img: '',
      text: pair('Ba hôm sau, ông Tư nghe tiếng đũa chạm chén. Nhã đã tự dọn mâm, chừa cho ông miếng cá ít xương.',
                 'Three days later, Tư heard chopsticks against a bowl. Nhã had set the table herself and saved him the piece with the fewest bones.')
    },
    'nha-om-missed': {
      title: pair('Chuyến đò sớm', 'The early ferry'), win: false, img: '',
      text: pair('Sáng hôm sau, ông Tư đưa Nhã lên chuyến đò đầu đi tìm thầy trên tỉnh. Cửa nhà khép lại, chiếc ghe còn buộc ở bến.',
                 'At first light, Tư helped Nhã onto the ferry to see a doctor upriver. He closed their door and left the boat tied at the pier.')
    }
  };
  function prepare(h, rand = Math.random) {
    if (h.day < 10 || h.ending) return false;
    let changed = false;
    if (!h.arc) {
      let previous;
      try { previous = localStorage.getItem(lastKey); } catch {}
      const active = arcs.filter(a => a.enabled);
      const others = active.filter(a => a.id !== previous);
      const pool = others.length ? others : active;
      h.arc = pool[Math.floor(rand() * pool.length)].id;
      try { localStorage.setItem(lastKey, h.arc); } catch {}
      changed = true;
    }
    if (h.arc === 'nha-om' && h.day >= 15) {
      if (!h.stormNights) {
        h.stormNights = [16 + Math.floor(rand()*2), 19 + Math.floor(rand()*2)];
        changed = true;
      }
      if (h.arcTarget !== 'hac-ngu') { h.arcTarget = 'hac-ngu'; changed = true; }
    }
    return changed;
  }
  const hints = {
    11: pair('Nhã đưa tay che miệng ho. “Ông ăn trước đi, để tui rót miếng nước.”',
             'Nhã covers a cough. “Go on and eat. I’ll pour myself some water.”'),
    14: pair('Nhã đặt đũa xuống. “Bữa nay tui mệt. Ông ngồi thêm chút nghen.”',
             'Nhã lays down her chopsticks. “I’m tired today. Sit with me a little longer?”')
  };
  function mealHint(h) {
    return h.arc === 'nha-om' && hints[h.day] ? line(hints[h.day]) : '';
  }
  function notice(h) {
    if (h.arc !== 'nha-om' || !h.stormNights) return '';
    if (h.stormNights.includes(h.day+1))
      return line(pair('Ông Tư: Trời này mai chắc bão. Để tui buộc lại dây ghe.',
                       'Tư: A storm tomorrow, by the look of it. I’ll lash the boat lines.'));
    return '';
  }
  function farewell(h) {
    if (h.day < 15 || h.ending) return '';
    return h.love >= 50
      ? line(pair('Nhã: Cơm nắm đây. Dù giỏ có rỗng ông cũng phải về ăn với tui.',
                  'Nhã: Here’s your rice. Even with an empty basket, come home for supper.'))
      : line(pair('Nhã: Ông nhớ coi con nước mà về. Tui không muốn chờ tới sáng.',
                  'Nhã: Watch the tide on your way back. I don’t want to wait till dawn.'));
  }
  const text = {
    doctor: pair('Nhã vịn mép bàn mà chân vẫn khuỵu. Thầy thuốc bắt mạch rồi đặt chén xuống. “Tui cần một vảy Hắc Ngư. Đêm bão mới thấy nó ngoài Khơi xa hay Vực Sâu.”',
                 'Nhã grips the table, but her knees buckle. The healer takes her pulse and sets down his cup. “I need a Black Leviathan scale. Look offshore or in the Depths on a stormy night.”'),
    medicine: pair('Thầy thuốc mở gói lá. “Thuốc này giúp cô ngủ được trong lúc chờ. Ba mươi xu một thang.” Nhã nhìn chiếc túi vải bên hông ông.',
                   'The healer unwraps a bundle of leaves. “This will help her sleep while we wait. Thirty coins.” Nhã glances at the purse on Tư’s belt.'),
    reunion: pair('Ông Tư đặt Hắc Ngư xuống thềm. Thầy thuốc gỡ một chiếc vảy. Khi tỉnh lại, Nhã kéo chiếc ghế sát giường. “Ngồi đây với tui, ông.”',
                  'Tư lays the Black Leviathan on the doorstep. The healer lifts a scale. When Nhã wakes, she pulls a chair to her bedside. “Sit here with me.”'),
    missed: pair('Bữa cuối đã nguội. Thầy thuốc cất cái cân trống vào túi. “Mình phải đưa cô lên tỉnh thôi, ông Tư.”',
                 'The last supper has gone cold. The healer puts away his empty scales. “We must take her upriver, Tư.”')
  };
  function deadline(h) {
    if (h.arc !== 'nha-om' || h.day < 21 || h.ending) return false;
    h.arcDeadline = true;
    return true;
  }
  const fishIndex = h => h.basket.findIndex(id => id.split(':')[0] === 'hac-ngu');
  function scene(h) {
    if (h.arc !== 'nha-om' || h.day < 15 || h.ending || !h.atHome) return '';
    if (!h.arcDoctor) return 'doctor';
    if (fishIndex(h) >= 0) return 'reunion';
    if (h.day >= 21 && (h.arcDeadline || h.meal)) return 'missed';
    return h.day >= 18 && !h.arcMedicine ? 'medicine' : '';
  }
  const choices = {
    doctor: [[pair('Ông Tư: Thầy ở lại với Nhã. Tui đi tìm.', 'Tư: Stay with Nhã. I’ll find it.'), 'listen']],
    medicine: [[pair('Mua thuốc · 30 xu · +6 ♥', 'Buy medicine · 30 coins · +6 ♥'), 'pay'],
               [pair('Để dành xu ra khơi · −2 ♥', 'Save the coins for the voyage · −2 ♥'), 'save']],
    reunion: [[pair('Ngồi bên Nhã', 'Sit with Nhã'), 'stay']],
    missed: [[pair('Đỡ Nhã ra bến đò', 'Help Nhã to the ferry'), 'ferry']]
  };
  function resolve(p, id, action, ui) {
    const h = p.family;
    if (scene(h) !== id || !choices[id].some(c => c[1] === action)) return;
    if (id === 'doctor') h.arcDoctor = true;
    if (id === 'medicine') {
      if (action === 'pay' && p.coins < 30) return;
      h.arcMedicine = action;
      if (action === 'pay') p.coins -= 30;
      ui.feelings(action === 'pay' ? 6 : -2);
    }
    if (id === 'reunion') {
      h.basket.splice(fishIndex(h), 1);
      ui.finish('nha-om-reunion');
    }
    if (id === 'missed') ui.finish('nha-om-missed');
    ui.commit();
  }
  function render(p, ui) {
    const id = scene(p.family);
    if (!id) return false;
    if (art[id]) {
      const image = ui.node(ui.parent, 'img');
      image.alt = '';
      image.loading = 'lazy';
      image.src = art[id];
    }
    ui.node(ui.parent, 'p', line(text[id])).className = 'w-dialogue';
    for (const [label, action] of choices[id]) {
      ui.button(ui.parent, line(label), () => resolve(p,id,action,ui),
                action === 'pay' && p.coins < 30).className = 'w-story-choice';
    }
    return true;
  }
  TW.arcNhaOm = { arcs, prepare, mealHint, notice, farewell, deadline, render, endings, art };
})();
