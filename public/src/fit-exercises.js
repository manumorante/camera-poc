const MIN_ROW_HEIGHT = 40;

/** Pairs the rows of a long circuit if they are too low, then shrinks the text until it fits, down to half its size. */
function fit(list) {
  const count = list.children.length;
  const paired = count > 2 && list.clientHeight / count < MIN_ROW_HEIGHT;
  list.classList.toggle('paired', paired);
  list.style.setProperty('--rows', paired ? Math.ceil(count / 2) : count);

  // Browsers round these heights, so one pixel of difference is not an overflow.
  const overflows = () =>
    [list, ...list.querySelectorAll('.exercise')].some((node) => node.scrollHeight > node.clientHeight + 1);
  let scale = 1;
  do {
    list.style.setProperty('--scale', scale);
    scale -= 0.1;
  } while (scale >= 0.5 && overflows());
}

const observer = new ResizeObserver(([{ target }]) => fit(target));

/** Fits a list of exercises now and whenever its room changes, as when the phone turns. Forgets the previous list. */
export function keepFitting(list) {
  observer.disconnect();
  observer.observe(list);
}
