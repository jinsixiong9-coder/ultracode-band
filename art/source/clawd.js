/* <clawd-anim scene="hot" scale="4" transparent paused> — Clawd pixel sprite player.
   Requires clawd.css. No framework, no shadow DOM, works as a custom element or plain JS. */
(() => {
  const SCENES = ["hot", "code", "coffee", "cat", "wave", "cheer", "think",
    "pizza", "burger", "rice", "rub", "sleepy", "idle"];

  class ClawdAnim extends HTMLElement {
    static get observedAttributes() {
      return ["scene", "scale", "speed", "transparent", "paused", "motion", "alt"];
    }

    connectedCallback() {
      if (!this.hasAttribute("role")) this.setAttribute("role", "img");
      this._apply();
    }

    attributeChangedCallback() {
      if (this.isConnected) this._apply();
    }

    _apply() {
      const scene = SCENES.includes(this.getAttribute("scene")) ? this.getAttribute("scene") : "hot";
      const cls = ["clawd", `clawd--${scene}`];
      if (this.hasAttribute("transparent")) cls.push("clawd--transparent");
      this.className = cls.join(" ");
      this.style.setProperty("--clawd-scale", this.getAttribute("scale") || "4");
      this.style.setProperty("--clawd-speed", this.getAttribute("speed") || "1");
      if (this.hasAttribute("paused")) this.dataset.paused = "true";
      else delete this.dataset.paused;
      if (this.hasAttribute("motion")) this.dataset.motion = this.getAttribute("motion");
      this.setAttribute("aria-label", this.getAttribute("alt") || `Clawd ${scene}`);
    }
  }

  if (!customElements.get("clawd-anim")) customElements.define("clawd-anim", ClawdAnim);

  // Optional helper for non-custom-element environments:
  // ClawdAnim.mount(document.querySelector("#avatar"), { scene: "coffee", scale: 3 });
  ClawdAnim.mount = (el, { scene = "hot", scale = 4, speed = 1, transparent = false, paused = false } = {}) => {
    el.classList.add("clawd", `clawd--${scene}`);
    if (transparent) el.classList.add("clawd--transparent");
    el.style.setProperty("--clawd-scale", scale);
    el.style.setProperty("--clawd-speed", speed);
    if (paused) el.dataset.paused = "true";
    return el;
  };

  window.ClawdAnim = ClawdAnim;
})();
