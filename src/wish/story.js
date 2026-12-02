(function(){
  const gifts=[
    ['tram','Trâm bạc',40,12,'Cài lên tóc rồi nè. Ông nhìn kỹ chưa, hay chỉ nhìn cái trâm?'],
    ['vong-ngoc','Vòng ngọc',90,18,'Mát tay ghê. Đeo cái này rồi tui không giặt đồ nữa đâu nha.'],
    ['ngoc-trai','Chuỗi ngọc trai',160,25,'Ngọc ở biển ra… ông lặn lấy hả? Thôi, nói xạo cũng được, tui thích.'],
    ['hoa-tai','Hoa tai vàng',300,35,'Cả xóm sẽ hỏi. Tui sẽ nói là chồng tui mua. Chồng tui đó.']
  ];
  const act=p=>p.family.day>=15?3:p.goldenCaught?2:1;
  function chapter(p){
    const h=p.family,seen=h.storySeen||{};
    if(h.day>=21)return 'final';
    if(p.goldenCaught&&!seen.fish)return 'fish';
    if(h.day===1&&!seen.roof)return 'roof';
    if(h.day>=3&&h.debt&&!seen.trader)return 'trader';
    if(h.day>=15&&!seen.temple)return 'temple';
    if(p.wishes>=3&&!seen.lady)return 'lady';
    if(p.goldenCaught&&!seen.pin)return 'pin';
    if(h.day>=5&&!seen.ba)return 'ba';
    return h.wasLate||h.hour>=21||h.scene==='late'?'lamp':'meal';
  }
  const scenes={
    roof:['lo-lang','Nhã: Ông coi nè, nồi cơm thành nồi canh rồi.\nÔng Tư: Mai tui câu được thì vá.\nNhã: Ông nói câu đó ba năm rồi.',[['Vá mái ngay',8,50,'roof'],['Hứa mai vá',-5,0]]],
    trader:['lo-lang','Lái buôn: Còn bốn ngày nha ông Tư. Không có tiền thì… thuyền, hoặc thứ khác.\nNhã (khoanh tay): Thứ khác là thứ gì?',[['Trả trước tiền nợ',6,60,'pay'],['Đuổi gã đi · nợ thêm 20 xu',3,0,'interest']]],
    fish:['ngoi-hien','Nhã: Cá biết nói? Ông uống rượu với ai ngoài biển?\nÔng Tư: Nó cho tui ước một điều.\nNhã (đặt đũa xuống): …Vậy sao ông không ước?',[['Kể chuyện ngoài biển',5,0],['Giữ kín điều ước',-10,0]]],
    pin:['thu-thai','Nhã: Vợ ông Bảy có cái trâm bạc. Tui thì có cọng rơm.',[['Mua trâm bạc',12,40,'pin'],['Ra biển xin cá vàng',0,0,'promise'],['Cọng rơm cũng đẹp',-8,0]]],
    meal:['gian-doi','Nhã: Ông đi từ sáng tới tối. Tui nói chuyện với con mèo.',[['Ngồi xuống ăn cơm với Nhã',10,20],['Đưa tiền cho Nhã đi chợ chơi',6,25],['Ông Tư: Tui rửa chén cho mình.',2,0]]],
    lamp:['cho-den-dau','Đèn dầu sắp cạn. Nhã ngủ gục bên mâm cơm đã nguội.',[['Đánh thức, xin lỗi',6,0],['Đắp chăn, để yên',3,0],['Ăn hết mâm rồi đi ngủ',-6,0]]],
    ba:['lo-lang','Con bé cháu bà Ba: Bà con sốt, không ai mua thuốc.\nNhã: Nhà mình cũng đâu dư.',[['Cho 30 xu mua thuốc · có mồi 3 ngày',-4,30,'ba'],['Nghe lời Nhã',4,0]]],
    lady:['thu-thai','Nhã: Nhà ngói thì có rồi. Giờ tui muốn cả vùng gọi tui là bà.\nÔng Tư: Bà… à, mình ơi, biển dạo này dữ lắm.',[['Ra biển ước',0,0,'promise'],['Từ chối',-20,0]]],
    temple:['don-ben','Mõ làng gõ. Bão đêm qua làm sập nửa mái đình.\nTrưởng xóm: Nhà nào góp được bao nhiêu thì góp.',[['Góp 100 xu · làng cứu giỏ cá',-5,100,'temple'],['Góp 20 xu',0,20],['Không góp',3,0]]],
    final:['buon','Cá Vàng: Một điều nữa thôi, ông lão. Lần này ước cho ai?',[['Ước cho Nhã được mọi thứ cô muốn',0,0,'wish'],['Ước biển yên cho cả xóm',0,0,'village'],['Không ước, về nhà',0,0,'home']]]
  };
  function conclusion(p,choice){
    const h=p.family;
    if(choice==='village'&&h.flags.temple)return 'ca-xom';
    if(choice==='wish'&&p.wishes>=4)return 'choi-la';
    if(choice==='wish'&&p.wishes>=3&&h.love>=60)return 'dinh-vang';
    return h.house===3&&h.love>=80?'nha-o-lai':h.love>=60?'bua-com':'mot-mai';
  }
  function dayEnd(p){
    const h=p.family;
    h.hungryDays=!p.coins&&!h.basket.length&&h.scene==='hungry'?(h.hungryDays||0)+1:0;
    h.coldDays=h.love<20?(h.coldDays||0)+1:0;
    if(!h.love && !h.skippedMeals)return 'Chiếc ghế trống';
    if(h.lastCalendar>=7&&h.debt&&!h.seized){
      if(h.love<30)return 'lai-buon';
      h.seized=true;p.boat='thuyen-thung';h.boatLevel=0;h.love=Math.max(0,h.love-30);
    }
    if(!h.love && !h.skippedMeals)return 'Chiếc ghế trống';
    if(h.coldDays>=3 && !h.skippedMeals)return 've-ngoai';
    if(h.hungryDays>=2 && !h.skippedMeals)return 'doi';
  }
  TW.story={act,chapter,scenes,gifts,conclusion,dayEnd};
})();
