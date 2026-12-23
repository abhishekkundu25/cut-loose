/** Makes an element with a class, inside of another. */
export function add<K extends keyof HTMLElementTagNameMap = "div">(parent: Element, name: string, tag: K = "div" as K, inside = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = name;
  if (inside) element.innerHTML = inside;
  parent.append(element);
  return element;
}

/** A button that does something. After a finger or a mouse it gives the keys back, since the space bar begins the next run. */
export function addButton(parent: Element, name: string, inside: string, press: () => void): HTMLButtonElement {
  const button = add(parent, name, "button", inside);
  button.type = "button";
  button.addEventListener("click", ({ detail }) => {
    press();
    if (detail > 0) button.blur();
  });
  return button;
}
