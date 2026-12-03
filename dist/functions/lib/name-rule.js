// Used by the standalone game and the Pages worker.
globalThis.wishRankName = function (value) {
  const name = typeof value === 'string' ? value.normalize('NFKC').trim() : '';
  if (!/^[\p{L}\p{N} ._-]{1,20}$/u.test(name)) return '';
  const plain = name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
  const joined = plain.replace(/[ ._-]/g,'');
  if (/fuck|shit|cunt|bitch|duma|ditme|ditma|duconme/.test(joined) ||
      /(?:^|[ ._-])(?:địt|đéo|lồn|cặc|đụ|đm|vcl|đcm)(?:$|[ ._-])/iu.test(name)) return '';
  return name;
};
