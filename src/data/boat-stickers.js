// Painted on the basket weave. Prices are cosmetic shop suggestions in xu.
(function () {
  const entries = [
    ['goldfish', 'Cá chép vàng', 'Golden carp', 35],
    ['wave', 'Sóng bạc', 'Silver tide', 25],
    ['lotus', 'Sen hồng', 'Pink lotus', 40],
    ['eye', 'Mắt biển', 'Sea eye', 30],
    ['swallow', 'Én xuân', 'Spring swallow', 35],
  ];
  const catalog = entries.map(([id, vi, en, price]) => ({id, vi, en, price}));
  function paint(id) {
    if (!catalog.some(item => item.id === id)) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 112;
    const g = canvas.getContext('2d');
    function fill(color, outline) {
      g.fillStyle = color;
      g.fill(new Path2D(outline));
    }
    function dot(x,y,r,color) {
      g.fillStyle=color; g.beginPath(); g.arc(x,y,r,0,2*Math.PI); g.fill();
    }
    const ivory='#fff1c9', honey='#ffbb40', coral='#ed796c', jade='#50cdb7', ink='#124451';
    if (id === 'goldfish') {
      fill(coral,'M98 52Q126 0 159 15L146 42Z M95 66Q123 102 143 88L135 64Z');
      fill(honey,'M86 55Q135 8 197 48Q211 59 199 64Q144 99 86 60Q65 88 37 90Q44 68 63 55Q42 39 35 16Q72 22 86 55Z');
      fill(ivory,'M152 37Q141 55 158 73Q139 64 140 53Q140 43 152 37Z');
      dot(184,49,5,ink);
    } else if (id === 'lotus') {
      fill(jade,'M34 80Q65 59 121 80Q163 61 223 80Q177 105 123 88Q76 105 34 80Z');
      fill(coral,'M125 78Q83 80 63 33Q107 34 124 61Q145 30 190 29Q169 79 125 78Z');
      fill('#ffbdba','M125 80Q94 55 125 8Q159 51 125 80Z');
      dot(125,73,6,honey);
    } else if (id === 'wave') {
      fill(jade,'M18 84Q55 87 85 53Q121 10 149 18Q172 20 168 42Q144 32 139 54Q133 73 158 73Q183 73 206 48Q193 91 148 94Q118 94 111 72Q75 103 18 84Z');
      fill(ivory,'M76 64Q123 0 154 17Q179 28 164 48Q160 32 144 36Q128 41 126 57Q122 34 136 27Q110 31 76 64Z');
      dot(181,22,5,ivory);dot(196,11,3,jade);
    } else if (id === 'eye') {
      fill(coral,'M18 61Q99 4 183 31L234 17Q219 42 196 52Q112 105 18 61Z');
      fill(ivory,'M42 60Q113 22 184 46Q125 86 42 60Z');
      dot(123,53,19,ink); dot(130,46,6,ivory);
    } else {
      fill(ivory,'M22 15Q69 25 118 46Q154 48 172 32Q184 21 197 33L226 32L200 44Q185 73 155 74L102 99L122 73Q76 64 22 15Z');
      fill(jade,'M48 12Q105 19 154 52Q136 65 113 60Z');
      fill(coral,'M170 41Q185 47 199 40Q190 56 175 58Z');
    }
    return canvas;
  }
  CV.data.boatStickers = {catalog, paint};
})();
