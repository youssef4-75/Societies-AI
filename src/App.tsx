import { useGame } from './logic/useGame';
import type { ScreenProps } from './components/common';
import { Home } from './components/Home';
import { PlayersForm } from './components/PlayersForm';
import { TeamFormation } from './components/TeamFormation';
import { TeamNaming } from './components/TeamNaming';
import { IntroCards } from './components/IntroCards';
import { GameScreen } from './components/game/GameScreen';
import { EndScreen } from './components/EndScreen';

export default function App() {
  const [state, dispatch] = useGame();
  return (
    <div className="phase" key={state.phase}>
      <Screen state={state} dispatch={dispatch} />
    </div>
  );
}

function Screen({ state, dispatch }: ScreenProps) {
  switch (state.phase) {
    case 'HOME':
      return <Home dispatch={dispatch} />;
    case 'PLAYERS':
      return <PlayersForm state={state} dispatch={dispatch} />;
    case 'TEAMS':
      return <TeamFormation state={state} dispatch={dispatch} />;
    case 'NAMING':
      return <TeamNaming state={state} dispatch={dispatch} />;
    case 'INTRO':
      return <IntroCards state={state} dispatch={dispatch} />;
    case 'PLAYING':
      return <GameScreen state={state} dispatch={dispatch} />;
    case 'ENDED':
      return <EndScreen state={state} dispatch={dispatch} />;
  }
}
