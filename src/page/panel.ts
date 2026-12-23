import { add } from "./dom.ts";
import type { Settings } from "./settings.ts";

export interface PanelHooks {
  onChange(settings: Settings): void;
  onClose(): void;
  /** Something was pressed. */
  onPress(): void;
}

/** The pause and the settings, which are the same thing. */
export class Panel {
  private readonly root: HTMLDialogElement;
  private readonly done: HTMLButtonElement;

  constructor(parent: Element, private readonly settings: Settings, private readonly hooks: PanelHooks) {
    this.root = add(parent, "panel", "dialog");
    this.root.setAttribute("aria-label", "Settings");
    const sheet = add(this.root, "sheet");
    this.slider(sheet, "Music", "music");
    this.slider(sheet, "Effects", "effects");
    this.toggle(sheet, "Mute", "muted");
    this.toggle(sheet, "Less movement", "calm");
    // Only where there is something that shakes.
    if ("vibrate" in navigator && matchMedia("(pointer: coarse)").matches) this.toggle(sheet, "Vibration", "buzz");
    this.done = add(sheet, "done", "button");
    this.done.type = "button";
    this.done.onclick = () => this.root.close();
    this.root.onclose = () => {
      hooks.onPress();
      hooks.onClose();
    };
    // Beside the sheet closes it too. A handler like this must not return false, or no switch could be turned.
    this.root.addEventListener("click", ({ target }) => target === this.root && this.root.close());
  }

  get isOpen(): boolean {
    return this.root.open;
  }

  /** `text` stands on the button that closes it. */
  open(text: string): void {
    if (this.root.open) return;
    this.done.textContent = text;
    this.root.showModal();
    this.done.focus({ preventScroll: true });
  }

  private slider(sheet: Element, name: string, key: "music" | "effects"): void {
    const row = add(sheet, "row", "label"), input = document.createElement("input"), paint = () => input.style.setProperty("--at", `${100 * Number(input.value)}%`);
    add(row, "", "span", name);
    Object.assign(input, { type: "range", min: "0", max: "1", step: "0.05", value: String(this.settings[key]) });
    paint();
    input.oninput = () => {
      this.settings[key] = Number(input.value);
      paint();
      this.hooks.onChange(this.settings);
    };
    input.onchange = () => this.hooks.onPress();
    row.append(input);
  }

  private toggle(sheet: Element, name: string, key: "muted" | "calm" | "buzz"): void {
    const row = add(sheet, "row", "label"), input = document.createElement("input");
    add(row, "", "span", name);
    Object.assign(input, { type: "checkbox", checked: this.settings[key] });
    input.setAttribute("role", "switch");
    input.onchange = () => {
      this.settings[key] = input.checked;
      this.hooks.onChange(this.settings);
      this.hooks.onPress();
    };
    row.append(input);
  }
}
