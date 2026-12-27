import { useAppStore } from '../../store/useAppStore.js';
import Icon from '../../ui/Icon.jsx';
import Sheet from '../../ui/Sheet.jsx';

// For someone new: play a first game with hints, or read the rules.
export default function HelpSheet({ onLearn, onClose }) {
  const showHelp = useAppStore((s) => s.showHelp);
  const then = (fn) => () => { onClose(); fn(); };
  return (
    <Sheet title="New here?" className="help-sheet" onClose={onClose}>
      <button className="help-pick learn-btn" onClick={then(onLearn)}><Icon name="bulb" size={26} /><span><strong>First game with hints</strong>Play one opponent, and be told what you can do at every step.</span></button>
      <button className="help-pick how-btn" onClick={then(() => showHelp(true))}><Icon name="book" size={26} /><span><strong>How to play</strong>The rules, with pictures.</span></button>
    </Sheet>
  );
}
