import { useEffect, useRef, useState } from 'react';
import { METRIC_ORDER } from '../../content/initialState';
import { COMBO_LABELS, METRIC_LABELS, STRINGS } from '../../content/strings';
import { detectCombination } from '../../logic/fateStones';
import type { MetricKey, TurnState } from '../../types';
import { FateStone } from '../FateStone';
import { Icon, METRIC_ICON } from '../Icon';

export function StoneStage({
  turn,
  onReroll,
  onChoose,
  onBonus,
}: {
  turn: TurnState;
  onReroll: (index: number) => void;
  onChoose: (index: number) => void;
  onBonus: (metric: MetricKey) => void;
}) {
  const combo = detectCombination(turn.stones);
  const magic = combo.combination === 'fiveOfAKind';
  const [rolls, setRolls] = useState<number[]>(() => turn.stones.map(() => 0));
  const prevLeft = useRef(turn.rerollsLeft);
  useEffect(() => {
    if (turn.rerollsLeft < prevLeft.current && turn.lastRerolled !== undefined) {
      const i = turn.lastRerolled;
      setRolls((r) => r.map((v, j) => (j === i ? v + 1 : v)));
    }
    prevLeft.current = turn.rerollsLeft;
  }, [turn.rerollsLeft, turn.lastRerolled]);

  return (
    <div className={`stonestage${magic ? ' stonestage--magic' : ''}`} data-no-pan>
      <div className="stonestage__tray">
        {turn.stones.map((v, i) => (
          <FateStone
            key={i}
            value={v}
            highlighted={combo.highlighted.includes(i)}
            magic={magic}
            rollKey={rolls[i] ?? 0}
            delay={(rolls[i] ?? 0) === 0 ? i * 90 : 0}
            size={66}
            selected={turn.step === 'CHOOSE_STONE' && turn.chosenStone === i}
            disabled={
              turn.step === 'REROLL' ? turn.rerollsLeft <= 0 : turn.step !== 'CHOOSE_STONE'
            }
            title={
              turn.step === 'REROLL'
                ? 'Reroll this stone'
                : turn.step === 'CHOOSE_STONE'
                  ? STRINGS.moveWith(v)
                  : undefined
            }
            onClick={
              turn.step === 'REROLL'
                ? () => onReroll(i)
                : turn.step === 'CHOOSE_STONE'
                  ? () => onChoose(i)
                  : undefined
            }
          />
        ))}
      </div>
      <div className="stonestage__info">
        {turn.step === 'REROLL' && (
          <>
            <span className="pips" aria-label={STRINGS.rerollsLeft(turn.rerollsLeft)}>
              {[0, 1, 2].map((i) => (
                <i key={i} className={i < turn.rerollsLeft ? 'on' : ''} />
              ))}
            </span>
            <span>{STRINGS.rerollHint(turn.rerollsLeft)}</span>
          </>
        )}
        {combo.amount > 0 && (
          <span className={`stonestage__combo${magic ? ' stonestage__combo--magic' : ''}`}>
            {magic ? `${STRINGS.magicCombo} ` : ''}
            {COMBO_LABELS[combo.combination]} Â· {STRINGS.bonusFor(combo.amount)}
          </span>
        )}
        {turn.step === 'CHOOSE_STONE' && <span>{STRINGS.chooseStone}</span>}
      </div>
      {turn.step === 'BONUS_CHOICE' && (
        <div className="stonebonus">
          <span className="stonebonus__label">
            {STRINGS.pickBonusStat} ({STRINGS.bonusFor(combo.amount)})
          </span>
          <div className="stonebonus__chips">
            {METRIC_ORDER.map((m) => (
              <button key={m} type="button" className="stonebonus__chip" onClick={() => onBonus(m)} data-no-pan>
                <Icon name={METRIC_ICON[m]} /> {METRIC_LABELS[m]} +{combo.amount}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
