// 레오르몬 계열 2판 도트 (04 7절 2판, 32×32). 직접 그린 것입니다.
// 필드 도트 시트가 없거나 못 쓸 때의 예비 그림이라 원작을 따라 그리지 않고, 색과 큰 특징
// (노란 아기 사자와 빨간 목걸이, 갈색 갈기의 노란 사자 수인과 검은 바지,
// 하늘색 무늬의 흰 사자 수인, 긴 송곳니 두 개와 주황 갈기의 네발 큰 사자)만 살렸습니다.
import { build, capsule, ellipse, poly, stamp } from '../build';
import type { PixelArt } from '../types';

const GOLD = ['#fff6c0', '#f7cf4a', '#cf961f', '#7c5412'] as const;
const GOLD_D = ['#e0b53a', '#b98322', '#7c5412'] as const;
const CREAM = ['#fffbe8', '#f6e7b4', '#cdb57a'] as const;
const MANE = ['#d08a4c', '#94552a', '#5e3215'] as const;
const RED = ['#ff8a7a', '#d8323a', '#8a1c22'] as const;
const PANTS = ['#5c606c', '#30333c', '#1a1c22'] as const;
const PANTS_D = ['#30333c', '#25272e', '#14151a'] as const;
const SNOW = ['#ffffff', '#f2f6fa', '#c9d4e0', '#8496ad'] as const;
const SNOW_D = ['#dfe6ee', '#b4c1d0', '#7a8ba2'] as const;
const SNOW_M = ['#b9c7d9', '#8a9cb5', '#5a6a84'] as const;
const SKY = ['#c8ecff', '#5ab8ff', '#2a6fb0'] as const;
const SABER = ['#fff2c4', '#f2c04a', '#c68a24', '#7c5214'] as const;
const SABER_D = ['#d9a43a', '#ad7a22', '#6e4612'] as const;
const ORANGE = ['#ffc070', '#f0842a', '#a8501a'] as const;
const ORANGE_D = ['#d8702a', '#b0561e', '#7a3612'] as const;
const FANG = ['#ffffff', '#f2ead0', '#b8a878'] as const;
const EYE = { E: '#14121c', H: '#ffffff', G: '#3ad07a', B: '#2a6fb0', Y: '#ffd84a' };

export const JERI_ART: Record<string, PixelArt> = {
  liollmon: build(
    32,
    [
      // 꼬리 (끝에 갈색 털뭉치)
      capsule(8, 21, 3, 15, 1.1, GOLD_D),
      ellipse(3, 14, 1.9, 1.9, MANE),
      // 먼 다리 둘
      capsule(10, 24, 9.5, 29.5, 1.9, GOLD_D),
      capsule(17, 24, 17.5, 29.5, 1.9, GOLD_D),
      // 몸통, 크림색 배
      ellipse(13.5, 22.5, 6.8, 4.6, GOLD),
      ellipse(15, 24.8, 4.4, 2, CREAM, { line: false }),
      // 가까운 다리 둘
      capsule(8, 25, 7.5, 29.5, 2, GOLD),
      capsule(15.5, 25, 15, 29.5, 2, GOLD),
      // 머리 뒤 갈기 시작 (작은 갈색 털)
      ellipse(18, 13.5, 6.4, 6, MANE),
      // 큰 머리, 주둥이
      ellipse(20, 15.5, 6, 5.4, GOLD),
      ellipse(24.2, 17.5, 3, 2.4, CREAM, { line: false }),
      // 귀
      ellipse(16, 9.8, 1.9, 1.9, GOLD),
      // 머리 위 갈기 한 줌
      poly(
        [
          [17, 10.5],
          [20.5, 7.5],
          [23.5, 10.5],
        ],
        MANE,
      ),
    ],
    [
      // 크고 둥근 눈
      stamp(21, 13, EYE, ['EH', 'EE']),
      stamp(26, 16, { N: '#5e3215' }, ['N']),
      stamp(24, 19, { M: '#7c5412' }, ['MM']),
      // 빨간 목걸이
      stamp(16, 19, { R: RED[1], r: RED[2], Y: '#ffd84a' }, ['rRRR', '.rRY']),
      // 발끝
      stamp(6, 29, { T: '#7c5412' }, ['T']),
      stamp(14, 29, { T: '#7c5412' }, ['T']),
    ],
  ),

  leomon: build(
    32,
    [
      // 꼬리 (끝에 갈색 털뭉치)
      capsule(12, 21, 6, 25, 1.1, GOLD_D),
      ellipse(5, 25.5, 1.8, 1.8, MANE),
      // 먼 다리 (검은 바지)
      capsule(14, 20, 12, 29.5, 2.4, PANTS_D),
      // 먼 팔
      capsule(12, 11, 9, 19, 2, GOLD_D),
      ellipse(8.5, 19.5, 1.9, 1.9, GOLD_D),
      // 가까운 다리
      capsule(18, 20, 19.5, 29.5, 2.5, PANTS),
      // 몸통 (맨 윗몸)
      poly(
        [
          [11, 9.5],
          [21, 9.5],
          [19.5, 20.5],
          [12.5, 20.5],
        ],
        GOLD,
      ),
      // 허리띠 자리 바지 윗단
      poly(
        [
          [12.5, 18.5],
          [19.8, 18.5],
          [19.8, 22],
          [12.5, 22],
        ],
        PANTS,
      ),
      // 큰 갈기
      ellipse(15.5, 6.5, 6.4, 6, MANE),
      // 얼굴
      ellipse(17.5, 6.8, 3.6, 3.6, GOLD),
      ellipse(20.5, 8, 2.2, 1.7, CREAM, { line: false }),
      // 가까운 팔 (주먹을 앞으로)
      capsule(20, 11, 24, 15.5, 2.2, GOLD),
      ellipse(25.5, 16.5, 2.4, 2.4, GOLD),
    ],
    [
      stamp(18, 5, EYE, ['EE']),
      stamp(21, 7, { N: '#5e3215' }, ['N']),
      // 가슴 근육 선
      stamp(14, 13, { L: '#cf961f' }, ['L..L', '.LL.']),
      // 허리띠
      stamp(12, 18, { Y: '#b8923e', y: '#7c5412' }, ['yYYYYYYy']),
      // 발
      stamp(10, 29, { F: '#cf961f', f: '#7c5412' }, ['fFF']),
      stamp(18, 29, { F: '#f7cf4a', f: '#7c5412' }, ['FFFf']),
    ],
  ),

  panjyamon: build(
    32,
    [
      // 꼬리
      capsule(12, 21, 6, 26, 1.2, SNOW_D),
      ellipse(5, 26.5, 1.8, 1.8, SNOW_M),
      // 먼 다리
      capsule(14, 20, 11.5, 29.5, 2.6, SNOW_D),
      // 먼 팔
      capsule(11.5, 11, 8, 19, 2.3, SNOW_D),
      ellipse(7.5, 19.5, 2.2, 2.2, SNOW_D),
      // 가까운 다리
      capsule(18.5, 20, 20, 29.5, 2.7, SNOW),
      // 큰 몸통
      poly(
        [
          [10.5, 9],
          [22, 9],
          [20.5, 21.5],
          [12, 21.5],
        ],
        SNOW,
      ),
      // 갈기 (흰 털, 그림자는 하늘빛)
      ellipse(15, 6.5, 6.8, 6.2, SNOW_M),
      ellipse(18, 7, 3.6, 3.7, SNOW),
      ellipse(21, 8.4, 2.2, 1.7, SNOW, { line: false }),
      // 가까운 팔 (굵은 팔, 얼음 주먹)
      capsule(20.5, 11, 24.5, 16, 2.6, SNOW),
      ellipse(26, 17.5, 2.7, 2.7, SKY),
    ],
    [
      stamp(18, 5, EYE, ['EB', 'E.']),
      stamp(22, 7, { N: '#2a6fb0' }, ['N']),
      // 하늘색 무늬 (얼굴·가슴·팔·다리)
      stamp(17, 3, { S: SKY[1] }, ['S.S']),
      stamp(13, 12, { S: SKY[1], s: SKY[2] }, ['S....S', '.S..S.', '..ss..']),
      stamp(21, 12, { S: SKY[1] }, ['S.S']),
      stamp(19, 23, { S: SKY[1] }, ['SS', '.SS']),
      // 허리 띠
      stamp(12, 20, { R: '#8496ad' }, ['RRRRRRRR']),
      // 발
      stamp(9, 29, { F: '#b4c1d0', f: '#7a8ba2' }, ['fFFF']),
      stamp(18, 29, { F: '#f2f6fa', f: '#8496ad' }, ['FFFFf']),
    ],
  ),

  saberleomon: build(
    32,
    [
      // 긴 꼬리
      capsule(6, 18, 1.5, 11, 1.2, SABER_D),
      ellipse(1.8, 10, 1.6, 1.8, ORANGE),
      // 먼 다리 둘
      capsule(8, 20, 6, 29.5, 2.2, SABER_D),
      capsule(19, 20, 20, 29.5, 2.2, SABER_D),
      // 몸통 (길고 큰 네발 몸)
      ellipse(13, 18.5, 9, 5.4, SABER),
      ellipse(14, 21.5, 6, 2, CREAM, { line: false }),
      // 등 갈기 (주황, 뒤로 흩날림)
      poly(
        [
          [9, 14],
          [16, 10],
          [22, 11],
          [17, 15],
        ],
        ORANGE_D,
      ),
      // 가까운 다리 둘
      capsule(9.5, 21, 10, 29.5, 2.5, SABER),
      capsule(21, 20, 23, 29.5, 2.6, SABER),
      // 큰 주황 갈기
      ellipse(22, 11.5, 6.2, 6.4, ORANGE),
      // 머리, 주둥이
      ellipse(24, 12.5, 4, 3.6, SABER),
      ellipse(27.5, 14, 2.6, 2.1, CREAM, { line: false }),
      // 긴 송곳니 두 개
      poly(
        [
          [25, 15],
          [27, 15],
          [26, 23.5],
        ],
        FANG,
      ),
      poly(
        [
          [28, 15],
          [30, 15],
          [29.5, 22.5],
        ],
        FANG,
      ),
    ],
    [
      stamp(25, 11, EYE, ['YE']),
      stamp(29, 13, { N: '#3a2210' }, ['N']),
      // 몸의 검은 줄무늬
      stamp(9, 15, { S: '#3a2210' }, ['S..S..S', 'S..S..S']),
      // 다리 발톱
      stamp(8, 29, { T: '#ffffff' }, ['T.T']),
      stamp(21, 29, { T: '#ffffff' }, ['T.T.T']),
    ],
  ),
};
