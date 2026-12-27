// Lets something that is not a button be reached and pressed from the keyboard. Spread the result on it.
export function pressable(label, onPress) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    onKeyDown: (e) => {
      if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      if (!e.repeat) onPress(e);
    },
  };
}
