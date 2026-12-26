/* 판 목록 차례(목록·아무거나·이전·다음이 이 차례를 따른다). 자료 파일 넷을 읽은 뒤에 읽는다.
   새 판은 원하는 자리에 id 를 넣는다. 여기 없는 판은 맨 뒤에 붙는다.
   차례 규칙(node tools/pan-test.mjs 가 본다): 바로 옆과 한 칸 건너까지 같은 작품·작가·비슷한 바탕색이 오지 않고, 바로 옆은 노는 방법이 다르다. 채만식 판은 12칸 넘게 떨어뜨린다. */
window.PAN_ORDER = [
  'unsu', 'dongbaek', 'changnae', 'seosi', 'bingjang', 'taepyeong_fare',
  'jangseung', 'heungbo_nolbo', 'teeth', 'hongsi', 'tokki_gan', 'nalgae',
  'sul_society', 'jindallae', 'mal', 'bae', 'unsu2', 'geumkong_noin',
  'dukkeobi', 'chisuk_econ', 'palbok', 'jindallae2', 'bombom', 'memil',
  'chohon', 'geumkong', 'shirt', 'yuri', 'dongji', 'yukwae',
  'cheongpodo', 'hosu', 'heosaeng_wife', 'doldam', 'gail', 'hayeo_dansim',
  'sul', 'hyangsu', 'gwageo', 'bsagam_r', 'narut', 'jeoljeong',
  'ome', 'gareuma', 'bandi', 'misterbang', 'geumjandi', 'nun',
  'bsagam', 'mannyeon_shirt', 'geojit', 'unsu_chisam', 'gochu', 'hayeo',
  'nim', 'mannyeon_q', 'sewol', 'alsu', 'geumkong_sujae', 'geunal',
];
(function () {
  const at = new Map(window.PAN_ORDER.map((id, i) => [id, i]));
  const P = window.PANS, k = p => at.has(p.id) ? at.get(p.id) : 1e4 + P.indexOf(p);
  P.sort((a, b) => k(a) - k(b));
})();
