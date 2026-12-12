# 필드 도트 출처 (서바이버 방식)

이 폴더의 시트는 원작 게임 **디지몬 스토리(DS)의 필드 도트**를 원래 픽셀 그대로 몸으로 쓰고, 귀·발·팔·날개 같은 부위만 칸마다 옮겨 대기(idle)·달리기(run)·공격(attack)·피격(hit) 칸을 만든 것입니다. 권리는 © BANDAI, © TOEI ANIMATION 등 각 권리자에게 있습니다.
2026-11-29에 사용자가 공개 저장소에 넣기로 정했습니다 (원작 도트를 거의 그대로 올리는 셈이라 저작권 신고 위험이 렌더를 줄인 도트보다 크다는 것을 알고 정함, CLAUDE.md 저작권 절). 원본 파일은 [Wikimon](https://wikimon.net)에 올라온 것이고, 원본 파일 자체는 저장소에 넣지 않습니다.

만든 곳: 개인 작업 프로젝트 DigimonDot (`digimon/<이름>/dot.py`, DigimonSurvivors 필드 도트와 같은 도구). 사용자가 시안 페이지에서 고른 안입니다.

형식: `<id>.png`(칸이 가로로 붙은 띠, 오른쪽 보기, 투명 배경) + `<id>.json`
(`w`·`h` 칸 크기, `frames[].ms` 칸 시간, `tags` 동작별 `[첫 칸, 끝 칸]`, `body` idle 몸 범위 `cx`·`feet`·`width`·`height`).
떨어진 조각 고침(2026-11-29, 사용자가 시안에서 고름): 고부리몬·고릴라몬·하피몬·피코데블몬·스트라이크드라몬·빌레몬은 움직일 때 발끝·날개 끝·귀가 몸에서 1~2칸 떨어져 떠 있던 칸을 DigimonDot `tools/fix_frags.py`로 붙였습니다(그 칸 말고는 같음, JSON 그대로). 메기드라몬·아이스데블몬·사쿠야몬·사이버드라몬은 사용자 메모(꼬리가 나뉨·다리만 따로 움직임·발 픽셀이 뜨거나 빠짐)대로 움직임 자체를 다시 만들었습니다(아래 표, 메기드라몬·아이스데블몬은 칸 키가 2칸 커짐).
그리기는 `../fieldDot.ts`, `../../components/FieldDotSprite.tsx`. 시트가 있는 디지몬은 `../official/`의 렌더 도트보다 먼저 씁니다. 적은 뒤집어 왼쪽을 보게 그립니다.
크기: 전투 칸에서는 모든 필드 도트를 같은 도트 크기로 그립니다(키 40칸 = 칸 높이, `FIELD_DOT_FULL_HEIGHT`). DS 도트가 원래 크기 비율대로 그려져 있어서 `../spriteScale.ts`(렌더 그림용)를 쓰지 않습니다.

| 게임 id | 원본 파일 (Wikimon) | 움직임 |
| :--- | :--- | :--- |
| `terriermon` | [Terriermon_dst_map.png](https://wikimon.net/File:Terriermon_dst_map.png) | 깡충 뛰는 달리기(귀가 늦게 따라옴), 공격은 입에서 녹색 탄 |
| `gargomon` | [Galgomon_dst_map.png](https://wikimon.net/File:Galgomon_dst_map.png) | 두 발 걷기, 공격은 총구 불꽃과 연사 |
| `rapidmon` | [Rapidmon_perfect_dst_map.png](https://wikimon.net/File:Rapidmon_perfect_dst_map.png) | 떠 있는 몸(둥실 대기·기울여 날기), 공격은 미사일 두 발 |
| `megagargomon` | [Saintgalgomon_dst_map.png](https://wikimon.net/File:Saintgalgomon_dst_map.png) | 무거운 한 걸음, 공격은 어깨 포드 미사일 |
| `guilmon` | [Guilmon_dst_map.png](https://wikimon.net/File:Guilmon_dst_map.png) | 꼬리 흔들기, 두 발 걷기, 공격은 파이어볼(빨강·크림 불덩이) |
| `growlmon` | [Growmon_dst_map.png](https://wikimon.net/File:Growmon_dst_map.png) | 꼬리 흔들기, 두 발 걷기, 공격은 엑조스트 플레임(불꽃 숨) |
| `wargrowlmon` | [Megalogrowmon_dst_map.png](https://wikimon.net/File:Megalogrowmon_dst_map.png) | 두 발 걷기, 공격은 아토믹 블래스터(가슴 포의 붉은 빔) |
| `gallantmon` | [Dukemon_dst_map.png](https://wikimon.net/File:Dukemon_dst_map.png) | 망토 흔들기, 두 발 걷기(두 발 칸을 발 모양대로 — 뒷발 픽셀이 빠지던 것을 고침), 공격은 로열 세이버(앞으로 찌르는 빛) |
| `megidramon` | [Megidramon_dssm_map.png](https://wikimon.net/File:Megidramon_dssm_map.png) | 날개 들썩임, 이동은 날아다님(뱀 꼬리 하반신이 몸과 함께 뜨고 말린 끝만 흔들림 — 꼬리를 다리처럼 딛게 해 갈라지던 것을 고침), 공격은 메기드 플레임 |
| `renamon` | [Renamon_dst_map.png](https://wikimon.net/File:Renamon_dst_map.png) | 꼬리 흔들기, 두 발 걷기, 공격은 다이아몬드 스톰(흰·하늘색 조각) |
| `kyubimon` | [Kyubimon_dst_map.png](https://wikimon.net/File:Kyubimon_dst_map.png) | 네발(아홉 꼬리 흔들기, 뒷발·앞발 번갈아), 공격은 호엔랑(푸른 불꽃) |
| `taomon` | [Taomon_dst_map.png](https://wikimon.net/File:Taomon_dst_map.png) | 소매 흔들기, 옷자락 아래 두 발, 공격은 부적(노랑·흰 빛) |
| `sakuyamon` | [Sakuyamon_dst_map.png](https://wikimon.net/File:Sakuyamon_dst_map.png) | 지팡이 흔들기, 두 발 걷기(발 칸을 발 모양대로 — 발끝 픽셀이 남던 것을 고침), 공격은 보라·흰 빛 |
| `impmon` | [Impmon_dst_map.png](https://wikimon.net/File:Impmon_dst_map.png) | DigimonSurvivors 필드 도트 확정판을 그대로 옮김 |
| `beelzemon` | [Beelzebumon_dst_map.png](https://wikimon.net/File:Beelzebumon_dst_map.png) | DigimonSurvivors 필드 도트 확정판을 그대로 옮김 |
| `monodramon` | [Monodramon_dssm_map.png](https://wikimon.net/File:Monodramon_dssm_map.png) | 팔 날개 들썩임, 두 발 걷기, 공격은 비트 너클(앞으로 뻗는 주황·노랑 빛) |
| `strikedramon` | [Strikedramon_dsle_map.png](https://wikimon.net/File:Strikedramon_dsle_map.png) | 뒤쪽 팔 흔들기, 두 발 걷기, 공격은 스트라이크 팽(할퀴는 빛) |
| `cyberdramon` | [Cyberdramon_dst_map.png](https://wikimon.net/File:Cyberdramon_dst_map.png) | 붉은 날개 들썩임, 두 발 걷기(두 발 칸을 발 모양대로 — 앞발 픽셀이 빠지던 것을 고침, 피격 때 날개 들림 1칸), 공격은 디솔레이션 클로(회청·흰 빛) |
| `justimon` | [Justimon_blitz_dst_map.png](https://wikimon.net/File:Justimon_blitz_dst_map.png) | 블리츠 암(DS 도트가 이것뿐). 빨간 머플러 흔들기, 두 발 걷기, 공격은 저스티스 킥(파랑·흰 빛) |
| `goblimon` | [Goburimon_dst_map.png](https://wikimon.net/File:Goburimon_dst_map.png) | 팔 흔들기, 두 발 걷기, 공격은 몽둥이질(앞으로 휘두르는 빛) |
| `vilemon` | [Evilmon_dst_map.png](https://wikimon.net/File:Evilmon_dst_map.png) | 박쥐 날개 들썩임, 두 발 걷기, 공격은 나이트메어 쇼크(붉은 빛) |
| `allomon` | [Allomon_dssm_map.png](https://wikimon.net/File:Allomon_dssm_map.png) | 꼬리 흔들기, 두 발 걷기, 공격은 다이노 버스트(불꽃 숨) |
| `icedevimon` | [Icedevimon_dssm_map.png](https://wikimon.net/File:Icedevimon_dssm_map.png) | 날개 들썩임, 이동은 날아다님(몸 전체가 떠서 날개를 치고 두 팔 손끝 흔들기 — 다리만 따로 움직이던 것을 고침), 공격은 프로스트 클로(얼음빛) |
| `musyamon` | [Musyamon_dssm_map.png](https://wikimon.net/File:Musyamon_dssm_map.png) | 망토 흔들기, 두 발 걷기, 공격은 일도양단(노란 칼빛) |
| `gekomon` | [Gekomon_dst_map.png](https://wikimon.net/File:Gekomon_dst_map.png) | 두 발 걷기, 공격은 나팔 불기(소리 빛) |
| `kuwagamon` | [Kuwagamon_dst_map.png](https://wikimon.net/File:Kuwagamon_dst_map.png) | 날개 들썩임, 두 발 걷기, 공격은 시저 암즈(집게 빛) |
| `pico_devimon` | [Picodevimon_dst_map.png](https://wikimon.net/File:Picodevimon_dst_map.png) | 두 날개 들썩임, 두 발 걷기, 공격은 바늘 찌르기(하늘색 빛) |
| `unimon` | [Unimon_dst_map.png](https://wikimon.net/File:Unimon_dst_map.png) | 네발 걸음(대각선 다리끼리 번갈아 — 앞다리로만 움직이던 것을 고침), 날개 들썩임, 공격은 홀리 샷(하늘색 빛) |
| `vajramon` | [Vajramon_dssm_map.png](https://wikimon.net/File:Vajramon_dssm_map.png) | 네발 걸음(대각선 다리끼리 번갈아 — 앞다리로만 움직이던 것을 고침), 공격은 쌍칼(노란 칼빛) |
| `zhuqiaomon` | [Zhuqiaomon_dst_map.png](https://wikimon.net/File:Zhuqiaomon_dst_map.png) | 날개 들썩임, 이동은 날아다님(두 발은 몸과 함께 뜸, 사용자 요청), 공격은 업화(불꽃 숨) |
| `gotsumon` | [Gottsumon_dst_map.png](https://wikimon.net/File:Gottsumon_dst_map.png) | DigimonSurvivors 필드 도트 확정판을 그대로 옮김 |
| `leomon` | [Leomon_dst_map.png](https://wikimon.net/File:Leomon_dst_map.png) | DigimonSurvivors 필드 도트 확정판(`art/FieldDot/src/Leomon_map.png`, 26×38)을 그대로 옮김. 팔 흔들기, 두 발 걷기, 공격은 수왕권(주먹에서 금빛 사자 머리 기운) |
| `saberleomon` | [Saberleomon_dst_map.png](https://wikimon.net/File:Saberleomon_dst_map.png) | 꼬리 끝 흔들기, 네발 엇갈려 달리기, 공격은 웅크렸다 덤벼드는 세 줄 할퀴기(흰·하늘색 빛) |

DS 필드 도트가 없는 아래 6종은 공식 **바이탈 브레이슬릿(VB) 컬러 도트**(Wikimon 3배 확대본)를 원래 픽셀로 되돌린 뒤 키 34~38칸으로 줄여 몸으로 썼습니다(칸마다 원본에서 가장 많이 쓰인 색을 골라 새 색을 만들지 않음, 고릴라몬은 색 잡티를 24색으로 정리). 원본 픽셀 그대로가 아니라 줄인 것이라는 점만 위와 다릅니다.

| 게임 id | 원본 파일 (Wikimon) | 움직임 |
| :--- | :--- | :--- |
| `gorillamon` | [Gorimon_vpet_vb.png](https://wikimon.net/File:Gorimon_vpet_vb.png) | 털 팔 흔들기, 두 발 걷기, 공격은 팔 대포 빔 |
| `harpymon` | [Harpymon_vpet_vb.png](https://wikimon.net/File:Harpymon_vpet_vb.png) | 날개짓(0→1→2칸 들고 끝을 뒤로 젖힘), 두 발 걷기, 공격은 깃털 날리기 |
| `thunderbirdmon` | [Thunderbirmon_vpet_vb.png](https://wikimon.net/File:Thunderbirmon_vpet_vb.png) | 날개짓(0→1→2칸 들고 끝을 뒤로 젖힘), 이동은 날아다님(발 픽셀이 빠지던 것을 고침), 공격은 낙뢰(번개 빔) |
| `mihiramon` | [Mihiramon_vpet_vb.png](https://wikimon.net/File:Mihiramon_vpet_vb.png) | 네발 걸음(대각선 다리끼리 번갈아, 발 밑 바닥줄은 그대로 — 발쪽 도트가 끊기던 것을 고침), 날개 통째로 휨(뿌리 1칸·끝 2칸)·꼬리 흔들기, 공격은 할퀴기 |
| `piddomon` | [Pidmon_vpet_vb.png](https://wikimon.net/File:Pidmon_vpet_vb.png) | 날개 통째로 휨(뿌리 1칸·끝 2칸), 이동은 날아다님(옷자락을 다리처럼 딛어 아래쪽이 깨지던 것을 고침), 공격은 홀리 스트라이크(노랑·흰 빛) |
| `sandiramon` | [Sandiramon_vpet_vb.png](https://wikimon.net/File:Sandiramon_vpet_vb.png) | 뱀(꼬리 끝·똬리 끝만 1칸씩), 공격은 독니 |

레오르몬·화이트레오몬(황주연 파트너 계열)도 DS 필드 도트가 없어 **바이탈 브레이슬릿(VB) 컬러 도트**를 썼습니다. DigimonDot `digimon/Liollmon/`·`digimon/Panjyamon/`(sources.txt, DECISION.md)에서 사용자가 시안으로 고른 안(1배 원래 픽셀, 레오르몬 46×39·화이트레오몬 50×55, 레오르몬은 92색을 64색으로 정리)을, 계열의 DS 도트(레오몬 키 39, 샤벨레오몬 38)와 크기 흐름을 맞추려고 위 6종처럼 칸 시트째 줄였습니다(2026-12-12 사용자 결정, 레오르몬 0.67배 → 키 26, 화이트레오몬 0.72배 → 키 41). 목표 칸마다 덮인 넓이가 가장 큰 원본 색을 고르고 어두운 외곽선 색은 60% 이상 덮일 때만 남겨, 새 색을 만들지 않았습니다.

| 게임 id | 원본 파일 (Wikimon) | 움직임 |
| :--- | :--- | :--- |
| `liollmon` | [Liollmon_vpet_vb.png](https://wikimon.net/File:Liollmon_vpet_vb.png) | VB 컬러 도트를 0.67배로 줄임. 아기 사자 네 발 걷기, 공격은 빛 숨결 |
| `panjyamon` | [Panjyamon_vpet_vb.png](https://wikimon.net/File:Panjyamon_vpet_vb.png) | VB 컬러 도트를 0.72배로 줄임. 흰 사자 수인 두 발 걷기(제자리 발 들기), 공격은 얼음 숨결 |

D-리퍼 계열 6종은 디지몬이 아니라 공식 작은 도트가 없어, 이 게임의 지금 그림(`../official/<id>.png`: 셋은 Wikimon 디지몬 마스터즈 3D 모델을 줄인 것, 서처·크리퍼·파라노이아는 직접 칠한 그림을 줄인 것 — `../official/SOURCES.md`)을 필드 도트 크기로 다시 줄여 몸으로 썼습니다. 줄이면서 사라진 부위(서처 홍채, 파라노이아 해골 눈구멍, 혼 스트라이커 붉은 채찍 꼬리, 옵티마이저 갈색 줄기·흰 발톱)는 원본을 보고 다시 그렸고, 움직임은 부위의 성격대로 붙였습니다(사용자 요청). 크리퍼는 목을 줄이고 눈을 키웠습니다(사용자 요청).

| 게임 id | 원본 | 움직임 |
| :--- | :--- | :--- |
| `reaper_searcher` | `../official/reaper_searcher.png` (직접 칠한 그림) | 촉수 세 묶음 번갈아, 뿔 들썩임, 공격은 눈에서 빔 |
| `reaper_creeper` | `../official/reaper_creeper.png` (직접 칠한 그림) | 다리 여덟을 거미처럼 두 무리로 번갈아, 눈 두리번, 공격은 눈 빔 |
| `reaper_paranoia` | `../official/reaper_paranoia.png` (직접 칠한 그림) | 두 팔 반대로 흔들기, 두 발 걷기, 공격은 주먹 빛 |
| `reaper_horn_striker` | `../official/reaper_horn_striker.png` (D-Reaper_ADR-06_Model_DM) | 붉은 채찍 꼬리 휨, 팔 흔들기, 두 발은 땅에 붙인 채 몸 출렁임(두 발이 겹친 그림), 공격은 뿔 찌르기 |
| `reaper_optimizer` | `../official/reaper_optimizer.png` (D-Reaper_ADR-08_Model_DM) | 날개가 통째로 휨, 두 팔 반대로, 갈색 줄기 끝 휨, 공격은 빔 |
| `d_reaper` | `../official/d_reaper.png` (Mother_D-Reaper_Model_Dm) | 회색 돌기 들썩임, 자락 양끝 일렁임, 공격은 붉은·금빛 빔 |
