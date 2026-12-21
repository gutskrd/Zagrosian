/**
 * Hevalo's first question, live on the homepage (Hevalo.astro): pick what "heval" means. A wrong
 * choice is marked and stays open for another try; the right one is confirmed and the answer's story
 * appears, with the way on into Hevalo. Works without the script too: the question is then shown
 * with its answer already given.
 */
export function initQuestion() {
  const root = document.querySelector<HTMLElement>('[data-question]');
  if (!root) return;
  const choices = [...root.querySelectorAll<HTMLButtonElement>('[data-choice]')];
  const result = root.querySelector<HTMLElement>('[data-question-result]');
  if (choices.length === 0 || !result) return;

  root.dataset.question = 'open';
  result.hidden = true;

  for (const choice of choices) {
    choice.addEventListener('click', () => {
      if (root.dataset.question === 'answered') return;
      if (choice.dataset.choice !== 'right') {
        choice.dataset.state = 'wrong';
        choice.setAttribute('aria-disabled', 'true');
        return;
      }
      choice.dataset.state = 'right';
      root.dataset.question = 'answered';
      for (const other of choices) other.setAttribute('aria-disabled', 'true');
      result.hidden = false;
      // Move focus to the answer, so keyboard and screen reader users hear it.
      result.focus({ preventScroll: true });
    });
  }
}
