// 이벤트 (02 9.6, 12.10). 글은 게임용으로 새로 쓴 것입니다.
import type { EventDef } from '../core/types';

export const events = [
  {
    id: 'calumon_play',
    acts: [1, 2],
    title: '길 잃은 동글몬',
    text: '골목 끝에서 하얀 디지몬이 귀를 펄럭이며 놀아 달라고 조른다. 함께 있으면 마음이 조금 가벼워질 것 같다. 어디론가 데려가고 싶어 하는 눈치이기도 하다.',
    choices: [
      { label: '같이 논다', effects: [{ op: 'heal', amount: 10 }] },
      { label: '따라가 본다', effects: [{ op: 'addRandomCard', rarity: 'common' }] },
    ],
  },
  {
    id: 'card_pile',
    acts: [1, 2],
    title: '버려진 카드 더미',
    text: '공터 구석에 카드가 수북이 쌓여 있다. 쓸 만한 것이 섞여 있을지도 모르지만, 손을 넣으면 날카로운 데이터 조각에 베일 것 같다.',
    choices: [
      {
        label: '뒤져 본다',
        effects: [
          { op: 'loseHp', amount: 5 },
          { op: 'offerCards', count: 3 },
        ],
      },
      { label: '주인을 찾아 준다', effects: [{ op: 'gainBits', amount: 25 }] },
    ],
  },
  {
    id: 'kenta_snack',
    acts: [1, 2, 3],
    title: '이성우의 간식',
    text: '이성우가 주머니에서 과자 봉지를 꺼내 흔든다. 배가 고프면 싸움도 못 한다며 반을 내민다. 남은 용돈도 조금 보태 주겠다고 한다.',
    choices: [
      {
        label: '나눠 먹는다',
        effects: [
          { op: 'heal', amount: 8 },
          { op: 'gainBits', amount: 20 },
        ],
      },
      { label: '괜찮다고 한다', effects: [{ op: 'gainBits', amount: 40 }] },
    ],
  },
  {
    id: 'hypnos_data',
    acts: [2, 3],
    title: '히프노스의 데이터',
    text: '히프노스의 통신이 디아크로 흘러든다. 전투에 쓸 만한 데이터를 보내 주겠다지만, 전송 중에 몸이 버틸지는 알 수 없다.',
    choices: [
      {
        label: '데이터를 받는다',
        effects: [
          { op: 'loseHp', amount: 8 },
          { op: 'addRandomCard', rarity: 'rare' },
        ],
      },
      { label: '통신을 끊고 쉰다', effects: [{ op: 'heal', amount: 12 }] },
    ],
  },
  {
    id: 'deva_shrine',
    acts: [2],
    title: '데바의 제단',
    text: '버려진 제단 위에서 디아크 칩 하나가 희미하게 빛난다. 둘레에는 깨진 데이터가 엉겨 있어, 집으면 무언가가 딸려 올 것 같다.',
    choices: [
      {
        label: '칩을 가져간다',
        effects: [{ op: 'addRandomChip' }, { op: 'addCard', cardId: 'bug_data' }],
      },
      { label: '둘레의 조각만 줍는다', effects: [{ op: 'gainBits', amount: 40 }] },
    ],
  },
  {
    id: 'digital_storm',
    acts: [2, 3],
    title: '디지털 폭풍',
    text: '앞길에 데이터 조각이 소용돌이친다. 뚫고 지나가면 다칠 테지만, 폭풍 속에는 쓸 만한 카드 데이터가 섞여 있다.',
    choices: [
      {
        label: '뚫고 간다',
        effects: [
          { op: 'loseHp', amount: 10 },
          { op: 'offerCards', count: 3, upgraded: true },
        ],
      },
      { label: '잦아들 때까지 기다린다', effects: [{ op: 'heal', amount: 12 }] },
    ],
  },
  {
    id: 'juri_cheer',
    acts: [1, 2, 3],
    title: '황주연의 응원',
    text: '황주연이 숨을 고르며 달려와 손에 쥔 카드를 흔든다. 다치지 말라며 응급 상자를 내밀고, 같이 가면 힘이 되어 주겠다고 한다.',
    choices: [
      { label: '고맙다고 한다', effects: [{ op: 'heal', amount: 15 }] },
      { label: '함께 가자고 한다', effects: [{ op: 'addCard', cardId: 'juri' }] },
    ],
  },
  {
    id: 'calumon_glow',
    acts: [3],
    title: '동글몬의 빛',
    text: '지친 동글몬의 이마에서 붉은 빛이 희미하게 깜빡인다. 손을 잡아 주면 그 빛이 디아크로 흘러들 것 같다. 아니면 조용히 쉬게 둘 수도 있다.',
    choices: [
      { label: '손을 잡는다', effects: [{ op: 'addCard', cardId: 'calumon' }] },
      { label: '쉬게 한다', effects: [{ op: 'heal', amount: 20 }] },
    ],
  },
  // ── 확장 1차 (02 14.2): 카드 지우기·강화, 최대 HP ──
  {
    id: 'data_recycle',
    acts: [1, 2],
    title: '데이터 분해기',
    text: '길가에 버려진 분해 장치가 아직 웅웅 돌아간다. 쓸모없는 카드를 넣으면 깨끗이 지워 줄 것 같다.',
    choices: [
      { label: '카드를 넣는다', effects: [{ op: 'removeCard' }] },
      { label: '부품을 떼어 판다', effects: [{ op: 'gainBits', amount: 30 }] },
    ],
  },
  {
    id: 'kazu_trade',
    acts: [1, 2, 3],
    title: '강재호의 카드 교환',
    text: '강재호가 카드 묶음을 펼쳐 보이며 교환하자고 한다. 내 카드 한 장을 주면 자기 카드 중 하나를 골라 주겠단다.',
    choices: [
      {
        label: '교환한다',
        effects: [{ op: 'addRandomCard', rarity: 'uncommon' }, { op: 'removeCard' }],
      },
      {
        label: '한 판 겨룬다',
        effects: [
          { op: 'loseHp', amount: 4 },
          { op: 'offerCards', count: 3 },
        ],
      },
    ],
  },
  {
    id: 'training_ground',
    acts: [1],
    title: '공터의 연습장',
    text: '아무도 없는 공터에 낡은 표적이 서 있다. 땀을 좀 흘리면 손에 익은 카드가 더 날카로워질 것 같다.',
    choices: [
      { label: '연습한다', effects: [{ op: 'loseHp', amount: 6 }, { op: 'upgradeCard' }] },
      { label: '쉰다', effects: [{ op: 'heal', amount: 8 }] },
    ],
  },
  {
    id: 'old_server',
    acts: [1, 2],
    title: '낡은 서버',
    text: '먼지 쌓인 서버에서 쓸 만한 보강 데이터가 새어 나온다. 몸에 맞추어 넣을 수도, 부품째 떼어 팔 수도 있다.',
    choices: [
      { label: '몸에 맞춘다', effects: [{ op: 'changeMaxHp', amount: 6 }] },
      { label: '부품을 판다', effects: [{ op: 'gainBits', amount: 50 }] },
    ],
  },
  {
    id: 'calumon_song',
    acts: [1, 2],
    title: '동글몬의 노래',
    text: '동글몬이 귀를 흔들며 콧노래를 부른다. 듣고 있으면 지친 몸이 풀리고, 따라 부르면 가슴 한쪽이 단단해지는 것 같다.',
    choices: [
      { label: '가만히 듣는다', effects: [{ op: 'heal', amount: 12 }] },
      { label: '함께 부른다', effects: [{ op: 'changeMaxHp', amount: 4 }] },
    ],
  },
  {
    id: 'tamer_note',
    acts: [1, 2, 3],
    title: '테이머의 쪽지',
    text: '벤치 위에 누군가 두고 간 덱 정리 쪽지가 있다. 쪽지대로 덱을 다듬어 볼 수도, 끼워 둔 비트만 챙길 수도 있다.',
    choices: [
      { label: '덱을 정리한다', effects: [{ op: 'removeCard' }] },
      { label: '비트만 챙긴다', effects: [{ op: 'gainBits', amount: 30 }] },
    ],
  },
  {
    id: 'glitch_mirror',
    acts: [2, 3],
    title: '깨진 거울',
    text: '금 간 거울 속의 파트너가 한 박자 늦게 움직인다. 오래 들여다보면 무언가를 얻겠지만 무언가를 빼앗길 것 같다.',
    choices: [
      { label: '들여다본다', effects: [{ op: 'changeMaxHp', amount: -6 }, { op: 'upgradeCard' }] },
      { label: '거울을 깬다', effects: [{ op: 'loseHp', amount: 6 }, { op: 'removeCard' }] },
    ],
  },
  {
    id: 'light_grains',
    acts: [2],
    title: '빛 알갱이',
    text: '하늘에서 반짝이는 데이터 알갱이가 눈처럼 내린다. 모으려면 뜨거운 알갱이에 손을 데어야 한다.',
    choices: [
      {
        label: '주워 모은다',
        effects: [
          { op: 'loseHp', amount: 5 },
          { op: 'changeMaxHp', amount: 8 },
        ],
      },
      { label: '가만히 바라본다', effects: [{ op: 'heal', amount: 14 }] },
    ],
  },
  {
    id: 'data_forge',
    acts: [2, 3],
    title: '데이터 대장간',
    text: '붉게 달아오른 코드 덩어리가 망치질을 기다린다. 카드를 넣어 두드리면 더 단단해지지만 불똥이 튄다.',
    choices: [
      { label: '단련한다', effects: [{ op: 'loseHp', amount: 8 }, { op: 'upgradeCard' }] },
      { label: '식은 조각을 챙긴다', effects: [{ op: 'gainBits', amount: 40 }] },
    ],
  },
  {
    id: 'reaper_trace',
    acts: [3],
    title: '디 리퍼의 흔적',
    text: '붉은 얼룩이 덱 가장자리까지 번져 있다. 물든 카드를 떼어 내면 깨끗해지겠지만 손끝이 저릴 것이다.',
    choices: [
      { label: '떼어 낸다', effects: [{ op: 'loseHp', amount: 6 }, { op: 'removeCard' }] },
      { label: '마음을 다잡는다', effects: [{ op: 'changeMaxHp', amount: 4 }] },
    ],
  },
  {
    id: 'hypnos_support',
    acts: [3],
    title: '히프노스의 지원',
    text: '히프노스가 마지막 지원 프로그램을 보내왔다. 카드 강화와 회복 중 하나만 받을 수 있다.',
    choices: [
      { label: '강화 프로그램', effects: [{ op: 'upgradeCard' }] },
      { label: '회복 프로그램', effects: [{ op: 'heal', amount: 15 }] },
    ],
  },
  {
    id: 'heavy_armor',
    acts: [3],
    title: '무거운 갑옷 데이터',
    text: '두꺼운 갑옷 데이터가 바닥에 굴러다닌다. 걸치면 몸은 단단해지지만 덱에 쓸모없는 조각이 섞여 든다.',
    choices: [
      {
        label: '걸친다',
        effects: [
          { op: 'changeMaxHp', amount: 10 },
          { op: 'addCard', cardId: 'bug_data' },
        ],
      },
      {
        label: '조각내 카드에 덧댄다',
        effects: [{ op: 'loseHp', amount: 6 }, { op: 'upgradeCard' }],
      },
    ],
  },
  // ── 새 이벤트 10개 (02 24.2): 한 막에만 나오고, 양쪽 선택지 모두 얻는 것이 있음 ──
  {
    id: 'rainy_stop',
    acts: [1],
    title: '비 오는 정류장',
    text: '갑자기 쏟아진 소나기에 버스 정류장으로 뛰어들었다. 빗소리에 묻혀 둘만 남으니, 쉬어 가기에도 몰래 연습하기에도 좋아 보인다.',
    choices: [
      { label: '비를 피한다', effects: [{ op: 'heal', amount: 12 }] },
      {
        label: '빗속에서 연습한다',
        effects: [
          { op: 'loseHp', amount: 4 },
          { op: 'offerCards', count: 3 },
        ],
      },
    ],
  },
  {
    id: 'street_tournament',
    acts: [1],
    title: '동네 카드 대회',
    text: '가게 앞에 접이식 탁자를 놓고 작은 카드 대회가 열렸다. 아슬아슬하게 이기고 나니, 주인이 상품을 고르라며 상자 두 개를 내민다.',
    choices: [
      { label: '카드 상자', effects: [{ op: 'offerCards', count: 3 }] },
      { label: '비트 상자', effects: [{ op: 'gainBits', amount: 45 }] },
    ],
  },
  {
    id: 'foggy_alley',
    acts: [1],
    title: '안개 낀 골목',
    text: '골목을 메운 안개 속에서 칩 하나가 깜빡인다. 안쪽에서는 낮은 으르렁거림이 들리고, 뒤에서는 사람들이 무슨 일이냐며 다가온다.',
    choices: [
      {
        label: '안개로 들어간다',
        effects: [{ op: 'loseHp', amount: 12 }, { op: 'addRandomChip' }],
      },
      { label: '사람들을 돌려보낸다', effects: [{ op: 'gainBits', amount: 30 }] },
    ],
  },
  {
    id: 'night_classroom',
    acts: [1],
    title: '밤의 교실',
    text: '아무도 없는 교실 책상에 덱을 전부 펼쳐 놓았다. 달빛 아래에서 보니 빼야 할 카드와 더 갈고닦을 카드가 또렷이 보인다.',
    choices: [
      { label: '덜어 낸다', effects: [{ op: 'removeCard' }] },
      { label: '밤새 다듬는다', effects: [{ op: 'loseHp', amount: 5 }, { op: 'upgradeCard' }] },
    ],
  },
  {
    id: 'broken_bridge',
    acts: [2],
    title: '끊어진 데이터 다리',
    text: '다리 한가운데가 뚝 끊겨 있고, 건너편에는 비트가 수북하다. 힘껏 뛰면 닿을 것 같지만, 짐을 줄여 아래로 돌아가는 길도 있다.',
    choices: [
      {
        label: '뛰어넘는다',
        effects: [
          { op: 'loseHp', amount: 6 },
          { op: 'gainBits', amount: 60 },
        ],
      },
      { label: '짐을 줄여 돌아간다', effects: [{ op: 'removeCard' }] },
    ],
  },
  {
    id: 'small_village',
    acts: [2],
    title: '작은 디지몬 마을',
    text: '비바람에 지붕이 날아간 마을에서 작은 디지몬들이 분주하다. 쉬어 가라며 자리를 내주지만, 일손이 모자란 것도 한눈에 보인다.',
    choices: [
      { label: '쉬어 간다', effects: [{ op: 'heal', amount: 18 }] },
      { label: '일을 돕는다', effects: [{ op: 'loseHp', amount: 5 }, { op: 'upgradeCard' }] },
    ],
  },
  {
    id: 'shaking_dark',
    acts: [2],
    title: '흔들리는 디아크',
    text: '디아크가 낯선 신호를 잡고 손안에서 떨린다. 그대로 받아들이면 큰 힘이 되겠지만 파트너의 몸에 무리가 갈 것 같다.',
    choices: [
      {
        label: '받아들인다',
        effects: [{ op: 'changeMaxHp', amount: -8 }, { op: 'addRandomChip' }],
      },
      { label: '걸러서 듣는다', effects: [{ op: 'offerCards', count: 3 }] },
    ],
  },
  {
    id: 'shelter_night',
    acts: [3],
    title: '대피소의 밤',
    text: '체육관 바닥에 담요가 빼곡하고, 창밖은 붉게 물들어 있다. 잠들지 못한 아이가 파트너의 손을 꼭 쥐고 놓지 않는다.',
    choices: [
      { label: '곁을 지킨다', effects: [{ op: 'changeMaxHp', amount: 6 }] },
      { label: '함께 눈을 붙인다', effects: [{ op: 'heal', amount: 16 }] },
    ],
  },
  {
    id: 'dark_card_shop',
    acts: [3],
    title: '불 꺼진 카드 가게',
    text: '늘 다니던 카드 가게의 진열장이 가장자리부터 붉게 물들고 있다. 귀한 카드가 아직 남아 있지만, 꺼내면 얼룩도 함께 묻어 나올 것이다.',
    choices: [
      {
        label: '카드를 꺼낸다',
        effects: [
          { op: 'addCard', cardId: 'bug_data' },
          { op: 'offerCards', count: 3, rarity: 'rare' },
        ],
      },
      { label: '내 덱을 지킨다', effects: [{ op: 'removeCard' }] },
    ],
  },
  {
    id: 'red_fog_signal',
    acts: [3],
    title: '붉은 안개 속 신호',
    text: '붉은 얼룩 너머에서 칩 하나가 끊어질 듯 신호를 보낸다. 손을 넣으면 타는 듯이 아프겠지만, 신호는 점점 약해지고 있다.',
    choices: [
      { label: '손을 뻗는다', effects: [{ op: 'loseHp', amount: 12 }, { op: 'addRandomChip' }] },
      { label: '물러나 숨을 고른다', effects: [{ op: 'heal', amount: 10 }] },
    ],
  },
] satisfies EventDef[];
