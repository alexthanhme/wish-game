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
    if(h.day>=15&&!seen.temple&&!h.flags?.temple)return 'temple';
    if(p.wishes>=3&&!seen.lady)return 'lady';
    if(p.goldenCaught&&!seen.pin)return 'pin';
    if(h.day>=5&&!seen.ba&&!h.flags?.helpedBa)return 'ba';
    // 04/12: vừa nhịn bữa thì không mở cảnh có lựa chọn ăn cơm (đèn dầu/bữa tối)
    if(h.scene==='hungry')return null;
    return h.wasLate||h.hour>=21||h.scene==='late'?'lamp':'meal';
  }
  const scenes={
    roof:['lo-lang','Nhã: Ông coi nè, nồi cơm thành nồi canh rồi.\nÔng Tư: Mai tui câu được thì vá.\nNhã: Ông nói câu đó ba năm rồi.',[['Vá mái ngay · bữa tối từ 2 lên 3 con cá',8,50,'roof'],['Hứa mai vá',-5,0]]],
    trader:['lo-lang','Lái buôn: Từ ngày thứ ba, mỗi sáng tính thêm {n} xu lãi. Hết ngày thứ bảy mà chưa trả hết nợ thì cô Nhã theo tôi.\nNhã (khoanh tay): Ông Tư, lo mà câu cá đi!',[['Trả trước tiền nợ',6,60,'pay'],['Đuổi gã đi · nợ thêm 20 xu',3,0,'interest']]],
    fish:['ngoi-hien','Nhã: Cá biết nói? Ông uống rượu với ai ngoài biển?\nÔng Tư: Nó cho tui ước một điều.\nNhã (đặt đũa xuống): …Vậy sao ông không ước?',[['Kể chuyện ngoài biển',5,0],['Giữ kín điều ước',-10,0]]],
    pin:['thu-thai','Nhã: Vợ ông Bảy có cái trâm bạc. Tui thì có cọng rơm.',[['Mua trâm bạc',12,40,'pin'],['Ra biển xin cá vàng',0,0,'promise'],['Cọng rơm cũng đẹp',-8,0]]],
    meal:['gian-doi','',[['Ngồi xuống ăn cơm với Nhã',10,20],['Đưa tiền cho Nhã đi chợ chơi',6,25],['Ông Tư: Tui rửa chén cho mình.',2,0]]],
    lamp:['cho-den-dau','Đèn dầu sắp cạn. Nhã ngủ gục bên mâm cơm đã nguội.',[['Đánh thức, xin lỗi',6,0],['Đắp chăn, để yên',3,0],['Ăn hết mâm rồi đi ngủ',-6,0]]],
    ba:['lo-lang','Con bé cháu bà Ba: Bà con sốt, không ai mua thuốc.\nNhã: Nhà mình cũng đâu dư.',[['Cho 30 xu mua thuốc · có mồi 3 ngày',-4,30,'ba'],['Nghe lời Nhã',4,0]]],
    lady:['thu-thai','Nhã: Nhà ngói thì có rồi. Giờ tui muốn cả vùng gọi tui là bà.\nÔng Tư: Bà… à, mình ơi, biển dạo này dữ lắm.',[['Ra biển ước',0,0,'promise'],['Từ chối',-20,0]]],
    temple:['don-ben','Mõ làng gõ. Bão đêm qua làm sập nửa mái đình.\nTrưởng xóm: Nhà nào góp được bao nhiêu thì góp.',[['Góp 100 xu · làng cứu giỏ cá',-5,100,'temple'],['Góp 20 xu',0,20],['Không góp',3,0]]],
    final:['buon','Cá Vàng: Một điều nữa thôi, ông lão. Lần này ước cho ai?',[['Ước cho Nhã được mọi thứ cô muốn',0,0,'wish'],['Ước biển yên cho cả xóm',0,0,'village'],['Không ước, về nhà',0,0,'home']]]
  };
  // 03/12: lời Nhã bữa tối xoay vòng, không lặp con mèo; ngày ở nhà thì không trách đi biển
  const mealLines=[
    ['Nhã: Ông đi từ sáng tới tối. Tui nói chuyện với con mèo.','Nhã: You were gone all day. I’ve been talking to the cat.'],
    ['Nhã: Gió ngoài khơi có lạnh không ông?','Nhã: Was the wind cold out there?'],
    ['Nhã: Hôm nay chợ đông lắm. Ai cũng hỏi ông câu được gì.','Nhã: The market was busy. Everyone asked what you caught.'],
    ['Nhã: Tui để phần ông chén canh chua đó.','Nhã: I saved you a bowl of sour soup.'],
    ['Nhã: Ông nhìn tui lâu vậy? Mặt tui dính lọ hả?','Nhã: Why are you staring? Is there soot on my face?'],
    ['Nhã: Đèn ngoài bến tắt hết rồi. Ông về trễ nữa là tui khóa cửa nghen.','Nhã: The pier lights are out. Come home later than this and I lock the door.'],
    ['Nhã: Bà Bảy kể chuyện ma biển, tui sợ muốn chết.','Nhã: Mrs Bảy told sea-ghost stories. I was scared stiff.']
  ];
  const homeLines=[
    ['Nhã: Hôm nay ông ở nhà cả ngày, vui ghê. Mà mai phải ra biển nghen.','Nhã: You stayed home all day, how nice. But tomorrow you go to sea.'],
    ['Nhã: Ở nhà phụ tui cả ngày, tối nay tui nấu ngon cho ông.','Nhã: You helped me all day, so tonight I cook something good.']
  ];
  function mealLine(p){
    const h=p.family,en=CV.i18n.lang()==='en',home=(h.seaHours||0)<.5,list=home?homeLines:mealLines;
    let i=(h.day*3+(home?1:0))%list.length;
    if(!home&&h.lastMealLine===i)i=(i+1)%list.length;
    if(!home)h.lastMealLine=i;
    return list[i][en?1:0];
  }
  function conclusion(p,choice){
    const h=p.family;
    if(choice==='village'&&h.flags.temple)return 'ca-xom';
    if(choice==='wish'&&p.wishes>=4)return 'choi-la';
    if(choice==='wish'&&p.wishes>=3&&h.love>=60&&h.love<85)return 'dinh-vang';
    return h.house===3&&h.love>=80?'nha-o-lai':h.love>=60?'bua-com':'mot-mai';
  }
  function dayEnd(p){
    const h=p.family;
    h.hungryDays=!p.coins&&!h.basket.length&&h.scene==='hungry'?(h.hungryDays||0)+1:0;
    h.coldDays=h.love<20?(h.coldDays||0)+1:0;
    if(!h.love && !h.skippedMeals)return 'Chiếc ghế trống';
    // 02/12: hết ngày 7 mà nợ chưa trả hết thì Nhã bỏ đi theo gã lái buôn (thua)
    if(h.lastCalendar>=7&&h.debt&&!h.seized)return 'lai-buon';
    if(!h.love && !h.skippedMeals)return 'Chiếc ghế trống';
    if(h.coldDays>=3 && !h.skippedMeals)return 've-ngoai';
    if(h.hungryDays>=2 && !h.skippedMeals)return 'doi';
  }
  TW.story={act,chapter,scenes,gifts,conclusion,dayEnd,mealLine};
})();
