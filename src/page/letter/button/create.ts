export function createPageLetterButton(letter: string): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('class', 'toggle-all-button letter-jump-button')
  button.textContent = letter
  return button
}
