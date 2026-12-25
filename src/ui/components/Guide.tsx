// 처음 하는 사람을 위한 안내 (04 T1-10). 수치는 data에서 읽어 규칙과 어긋나지 않게 함.
import { constants, getForm, getTamers } from '../../data/index';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-4">
      <h3 className="mb-1 font-bold text-sky-200">{title}</h3>
      <div className="text-sm leading-relaxed text-slate-300">{children}</div>
    </section>
  );
}

export function GuideContent() {
  const accelPct = Math.round(constants.ACCEL_PER_POINT * 100);
  return (
    <div data-testid="guide">
      <Section title="목표">
        카드를 모아 덱을 키우며 지도를 따라 올라갑니다. 막마다 끝에 보스가 있고,{' '}
        {constants.ACT_COUNT}막의 보스까지 쓰러뜨리면 승리합니다. HP가 0이 되면 처음부터 다시
        합니다.
      </Section>
      <Section title="카드 내기">
        카드를 <b>위로 끌어 올리면</b> 냅니다. 적을 고르는 카드는 <b>적 위에 놓습니다</b>. 끌기가
        불편하면 카드를 눌러 고른 뒤, 적이나 &quot;여기를 눌러 내기&quot;를 누르세요. 카드를 길게
        누르면 크게 볼 수 있습니다.
      </Section>
      <Section title="메모리">
        카드 왼쪽 위 숫자가 메모리 비용입니다. 메모리는 턴마다 다시 채워집니다. 턴마다{' '}
        {constants.HAND_SIZE}장을 뽑고, 쓰지 않은 카드는 턴이 끝나면 버려집니다.
      </Section>
      <Section title="진화 (디아크)">
        진화 버튼을 누르면 메모리를 써서 파트너가 한 단계 진화합니다. 진화하면 임시 HP와 더 센
        공격력, 그리고 필살기 카드를 얻습니다. 진화는 그 전투가 끝나면 풀립니다.
        <br />
        진화 비용은 전투 턴이 지날 때마다 {constants.EVOLVE_WAIT_DISCOUNT}씩 싸집니다(1 아래로는 안
        내려감). 다영 · 진의 임프몬은 단계를 건너뛰어 진화하므로 턴마다{' '}
        {constants.EVOLVE_WAIT_DISCOUNT + constants.SKIP_EVOLVE_WAIT_BONUS}씩 싸집니다. 일찍 진화해
        오래 쓸지, 기다려 싸게 할지 고르세요.
        <br />
        <b>지금 카드를 낼까, 진화에 아껴 둘까</b>가 이 게임의 고민거리입니다.
      </Section>
      <Section title="전투 목표">
        {constants.GOAL_FROM_ACT}막부터 일반 전투마다 목표가 하나 뜹니다. 해내고 이기면{' '}
        {constants.GOAL_BITS} 비트를 더 받습니다. 놓쳐도 잃는 것은 없습니다.
      </Section>
      <Section title="파트너 패시브">
        파트너마다 싸우는 법이 다릅니다. 진화하면 패시브도 세집니다.
        {getTamers().map((t) => (
          <span key={t.id} className="block">
            <b>
              {getForm(t.line, 'rookie').name}: {getForm(t.line, 'rookie').passive?.name}
            </b>{' '}
            {t.style}
          </span>
        ))}
        자세한 수치는 전투에서 <b>파트너의 정보 판</b>을 누르면 나옵니다.
      </Section>
      <Section title="당겨쓰기와 가속">
        메모리가 모자라도 -{constants.MAX_OVERDRAW}까지 당겨 쓸 수 있습니다. 대신 메모리가 0 아래인
        채로 턴을 끝내면, 모자란 만큼 모든 적이 <b>가속</b>을 얻어 다음 공격이 1점당 +{accelPct}%
        세집니다. 당겨쓰기 전에 화면에 경고가 나옵니다.
      </Section>
      <Section title="카드 용어">
        <b>실드</b>: 피해를 먼저 막습니다. 내 턴이 다시 오면 사라집니다(첫 턴 제외, 요새 패시브는
        일부가 남음).
        <br />
        <b>힘</b>: 공격 한 번마다 피해가 그만큼 늘어납니다. 그 전투 동안 남습니다.
        <br />
        <b>약화</b>: 걸린 쪽이 주는 공격 피해 ×{constants.WEAK_MULT}. <b>취약</b>: 걸린 쪽이 받는
        공격 피해 ×{constants.VULNERABLE_MULT}. 숫자는 남은 턴 수입니다.
        <br />
        <b>소멸</b>: 내면 이번 전투에서 사라집니다. <b>보존</b>: 턴이 끝나도 손패에 남습니다.
      </Section>
      <Section title="동료">
        동료 카드를 내면 무대 왼쪽 위 동료 자리(최대 {constants.COMPANION_SLOTS}명)에 남아, 전투가
        끝날 때까지 정해진 때마다 도와줍니다.
      </Section>
      <Section title="적의 인텐트">
        적 위의 표시가 다음 행동입니다. ⚔는 공격과 피해량, 🛡는 방어, ▲는 강해지기, ▼는 방해, ✦는
        여러 가지입니다. 적을 <b>누르면</b>(카드를 고른 중이면 길게) 행동의 내용과 걸린 상태의 뜻을
        볼 수 있습니다. 내 파트너의 정보 판과 동료 이름도 눌러 보세요.
        <br />
        공격 카드를 고르면 적마다 <b>예상 피해</b>가 보입니다. 턴 끝 버튼 옆의 <b>받을 피해</b>는
        지금 턴을 끝내면 잃을 HP입니다(실드와 임시 HP를 뺀 값).
      </Section>
      <Section title="속성">
        백신은 바이러스에, 바이러스는 데이터에, 데이터는 백신에 강합니다. 강한 쪽은 피해가 ×
        {constants.ATTR_STRONG}, 약한 쪽은 ×{constants.ATTR_WEAK}입니다.
      </Section>
      <Section title="지도">
        점선 고리가 도는 칸만 갈 수 있습니다. 전투, 강적(붉은 마름모, 위에 적 속성), 이벤트, 상점,
        휴식, 보물이 있고, 맨 위가 보스입니다. 휴식에서는 HP를 회복하거나 카드를 강화합니다.
      </Section>
    </div>
  );
}
