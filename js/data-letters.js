/* 그날의 답장 — 질문·고민 축·출처 목록
 * 고민 축 7개, 질문 5개. 모든 인물 데이터는 js/data-figures.js.
 */

const ERAS = [
  { key: '삼국', label: '삼국·남북국' },
  { key: '고려', label: '고려' },
  { key: '조선 전기', label: '조선 전기' },
  { key: '조선 중기', label: '조선 중기' },
  { key: '조선 후기', label: '조선 후기' },
  { key: '개화기', label: '개화기' },
  { key: '일제강점기', label: '일제강점기' },
  { key: '근현대', label: '근현대' },
];

const FIELDS = [
  { key: '군사', label: '군사' },
  { key: '정치', label: '정치·외교' },
  { key: '학문', label: '학문·사상' },
  { key: '문학', label: '문학' },
  { key: '예술', label: '예술' },
  { key: '과학', label: '과학·기술' },
  { key: '경제·사회', label: '경제·사회' },
  { key: '독립운동', label: '독립운동' },
];

const CONCERNS = {
  burnout: { label: '번아웃', short: '지침', line: '지금 너무 지쳐서 아무것도 못 하겠어' },
  lonely:  { label: '외로움', short: '외로움', line: '아무도 나를 모르는 것 같아' },
  career:  { label: '진로·도전', short: '진로', line: '무엇을 해야 할지, 시작이 두려워' },
  belief:  { label: '신념·선택', short: '신념', line: '옳은 일인데 손해가 두려워' },
  failure: { label: '실패·재기', short: '재기', line: '실패했고, 다시 일어설 자신이 없어' },
  anxiety: { label: '불안', short: '불안', line: '앞이 보이지 않아 불안해' },
  loss:    { label: '상실·그리움', short: '상실', line: '잃어버린 것이 너무 커' },
};

/* 각 선택지: concern(고민 축 가중치), trait(인물 성향 가중치) */
const QUESTIONS = [
  {
    scene: '요즘을 돌아보면',
    title: '요즘, 가장 지쳤던 순간은 언제였나요?',
    options: [
      { text: '아무리 해도 일이 끝나지 않던 밤', concern: 'burnout', trait: { hand: 1, ground: 1 } },
      { text: '여럿이 웃는데 나만 혼자였던 자리', concern: 'lonely', trait: { heart: 1, water: 1 } },
      { text: '무엇을 해야 할지 몰라 멈춰 있던 시간', concern: 'career', trait: { sky: 1 } },
      { text: '옳다고 믿은 일로 누군가와 부딪친 뒤', concern: 'belief', trait: { stone: 2 } },
    ],
  },
  {
    scene: '그날의 마음',
    title: '그때 가장 크게 남은 감정은 무엇이었나요?',
    options: [
      { text: '“내가 부족해서 그런 거야”라는 자책', concern: 'failure', trait: { stone: 1 } },
      { text: '“왜 아무도 모를까” 하는 서운함', concern: 'lonely', trait: { heart: 1 } },
      { text: '“이대로 괜찮을까” 하는 막연한 두려움', concern: 'anxiety', trait: { sky: 1 } },
      { text: '“그래도 해야지” 하는 오기', concern: 'career', trait: { fire: 2 } },
      { text: '“돌아오지 않는다”는 허전함', concern: 'loss', trait: { water: 1, heart: 1 } },
    ],
  },
  {
    scene: '앞으로를 그린다면',
    title: '앞으로 가장 바라는 것은 무엇인가요?',
    options: [
      { text: '아무것도 하지 않는 며칠', concern: 'burnout', trait: { water: 1 } },
      { text: '다시 시작할 수 있는 용기', concern: 'failure', trait: { fire: 1 } },
      { text: '흔들리지 않는 중심', concern: 'belief', trait: { stone: 2 } },
      { text: '그 사람이 남긴 것을 이어 가는 일', concern: 'loss', trait: { heart: 1, sky: 1 } },
    ],
  },
  {
    scene: '요즘의 나',
    title: '요즘 나를 움직이는 것은 무엇인가요?',
    options: [
      { text: '마감과 책임', concern: 'burnout', trait: { ground: 2, quill: 1 } },
      { text: '미련과 그리움', concern: 'loss', trait: { water: 1, heart: 1 } },
      { text: '호기심과 욕심', concern: 'career', trait: { fire: 2 } },
      { text: '앞날에 대한 걱정', concern: 'anxiety', trait: { sky: 1, ground: 1 } },
    ],
  },
  {
    scene: '편지에서 듣고 싶은 말',
    title: '지금 이 편지에서 가장 듣고 싶은 말은 무엇인가요?',
    options: [
      { text: '“너무 걱정하지 마”', concern: 'anxiety', trait: { water: 1 } },
      { text: '“다시 해도 된다”', concern: 'failure', trait: { fire: 1 } },
      { text: '“너는 혼자가 아니다”', concern: 'lonely', trait: { heart: 2 } },
      { text: '“그 길이 맞다”', concern: 'belief', trait: { stone: 1 } },
    ],
  },
];

/* 인물별 백과사전 항목 (대조표는 SOURCES.md) */
const SOURCES = {
  'gwanggaeto':      { title: '광개토왕',   url: 'https://encykorea.aks.ac.kr/Article/E0005057' },
  'eulji':           { title: '을지문덕',   url: 'https://encykorea.aks.ac.kr/Article/E0042969' },
  'kim-yusin':       { title: '김유신',     url: 'https://encykorea.aks.ac.kr/Article/E0010086' },
  'choi-chiwon':     { title: '최치원',     url: 'https://encykorea.aks.ac.kr/Article/E0057711' },
  'wanggeon':        { title: '태조(왕건)', url: 'https://encykorea.aks.ac.kr/Article/E0059032' },
  'seo-hui':         { title: '서희',       url: 'https://encykorea.aks.ac.kr/Article/E0028321' },
  'gang-gamchan':    { title: '강감찬',     url: 'https://encykorea.aks.ac.kr/Article/E0000954' },
  'jeong-mongju':    { title: '정몽주',     url: 'https://encykorea.aks.ac.kr/Article/E0050190' },
  'sejong':          { title: '세종',       url: 'https://encykorea.aks.ac.kr/Article/E0029857' },
  'jang-yeongsil':   { title: '장영실',     url: 'https://encykorea.aks.ac.kr/Article/E0048697' },
  'sinsaimdang':     { title: '신사임당',   url: 'https://encykorea.aks.ac.kr/Article/E0033037' },
  'heo-nanseolheon': { title: '허난설헌',   url: 'https://encykorea.aks.ac.kr/Article/E0063034' },
  'hwang-jini':      { title: '황진이',     url: 'https://encykorea.aks.ac.kr/Article/E0065346' },
  'yi-hwang':        { title: '이황',       url: 'https://encykorea.aks.ac.kr/Article/E0046626' },
  'ryu-seongryong':  { title: '유성룡',     url: 'https://encykorea.aks.ac.kr/Article/E0041546' },
  'yi-sunsin':       { title: '이순신',     url: 'https://encykorea.aks.ac.kr/Article/E0044900' },
  'jeong-yagyong':   { title: '정약용',     url: 'https://encykorea.aks.ac.kr/Article/E0050549' },
  'park-jiwon':      { title: '박지원',     url: 'https://encykorea.aks.ac.kr/Article/E0021216' },
  'jeongjo':         { title: '정조',       url: 'https://encykorea.aks.ac.kr/Article/E0050867' },
  'kim-mandeok':     { title: '김만덕',     url: 'https://encykorea.aks.ac.kr/Article/E0076304' },
  'kim-jeongho':     { title: '김정호',     url: 'https://encykorea.aks.ac.kr/Article/E0010423' },
  'jeon-bongjun':    { title: '전봉준',     url: 'https://encykorea.aks.ac.kr/Article/E0049437' },
  'kim-okgyun':      { title: '김옥균',     url: 'https://encykorea.aks.ac.kr/Article/E0009911' },
  'na-hyeseok':      { title: '나혜석',     url: 'https://encykorea.aks.ac.kr/Article/E0011547' },
  'ahn-junggeun':    { title: '안중근',     url: 'https://encykorea.aks.ac.kr/Article/E0035026' },
  'yu-gwansun':      { title: '유관순',     url: 'https://encykorea.aks.ac.kr/Article/E0041268' },
  'kwon-giok':       { title: '권기옥',     url: 'https://encykorea.aks.ac.kr/Article/E0006852' },
  'kim-maria':       { title: '김마리아',   url: 'https://encykorea.aks.ac.kr/Article/E0009065' },
  'bang-jeonghwan':  { title: '방정환',     url: 'https://encykorea.aks.ac.kr/Article/E0021783' },
  'han-yongun':      { title: '한용운',     url: 'https://encykorea.aks.ac.kr/Article/E0061853' },
  'yoon-dongju':     { title: '윤동주',     url: 'https://encykorea.aks.ac.kr/Article/E0042294' },
  'kim-gu':          { title: '김구',       url: 'https://encykorea.aks.ac.kr/Article/E0008753' },
};

/* 균형 가중치 — tools/calibrate.py 가 전 조합 시뮬레이션으로 조정 (같은 고민 축 안에서 인물이 고르게 선택되도록) */
window.AFFINITY = {"eulji":{"burnout":0.12,"anxiety":0.08},"gang-gamchan":{"burnout":-0.24,"failure":0.04},"sejong":{"burnout":-0.12,"belief":0.15},"heo-nanseolheon":{"burnout":0.34,"lonely":-0.24,"loss":-0.1},"yi-hwang":{"burnout":0.07,"belief":-0.12},"jeong-yagyong":{"burnout":-0.35,"belief":-0.26,"failure":-0.03},"kim-jeongho":{"burnout":0.02,"belief":-0.04},"kim-maria":{"burnout":0.2,"belief":-0.06},"bang-jeonghwan":{"burnout":-0.03,"loss":-0.17},"choi-chiwon":{"lonely":0.44,"career":0.21},"sinsaimdang":{"lonely":-0.22,"loss":0.03},"hwang-jini":{"lonely":-0.0,"belief":0.51},"na-hyeseok":{"lonely":-0.14,"belief":0.11},"kwon-giok":{"lonely":0.16,"career":-0.27},"han-yongun":{"lonely":-0.13,"loss":0.2},"yoon-dongju":{"lonely":0.14,"anxiety":0.0},"gwanggaeto":{"career":-0.18,"anxiety":0.15},"kim-yusin":{"career":-0.29,"failure":-0.14},"jang-yeongsil":{"career":0.7,"failure":0.35},"park-jiwon":{"career":0.15,"failure":0.2},"kim-mandeok":{"career":-0.12,"loss":-0.17},"kim-okgyun":{"career":-0.21,"failure":-0.15},"wanggeon":{"belief":0.15,"failure":0.06},"seo-hui":{"belief":0.32,"anxiety":0.19},"jeong-mongju":{"belief":0.14,"loss":0.6},"yi-sunsin":{"belief":-0.15,"failure":-0.38},"jeongjo":{"belief":0.07,"anxiety":-0.24},"jeon-bongjun":{"belief":-0.19,"failure":-0.18},"ahn-junggeun":{"belief":-0.01,"anxiety":-0.32},"yu-gwansun":{"belief":-0.23,"loss":-0.02},"kim-gu":{"belief":-0.39,"loss":-0.37},"ryu-seongryong":{"failure":0.24,"anxiety":0.14}};
