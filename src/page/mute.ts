/** One small button in the corner that turns the sound off and on. `turn` is told of each press. */
export function addMute(root: HTMLElement, isMuted: boolean, turn: (isMuted: boolean) => void): void {
  const button = root.appendChild(document.createElement("button")), show = (): void => {
    button.setAttribute("aria-label", isMuted ? "Turn the sound on" : "Turn the sound off");
    button.classList.toggle("muted", isMuted);
  };
  button.className = "mute";
  button.type = "button";
  button.innerHTML = '<svg viewBox="0 0 24 24"><path class="box" d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="off" d="m15.5 9.5 5 5m0-5-5 5"/></svg>';
  button.addEventListener("click", ({ detail }) => {
    turn((isMuted = !isMuted));
    show();
    // Pressed with a finger or a mouse, it must not keep the keys: the space bar begins the next run.
    if (detail > 0) button.blur();
  });
  show();
}
