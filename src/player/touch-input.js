const $ = id => document.getElementById(id);

// Implements the same flight axes and one-shot commands as Input, without installing
// keyboard, mouse or gamepad handlers. Each held control owns its own pointer.
export class TouchInput {
  constructor(game) {
    this.game = game;
    this.enabled = false;
    this.invert = false;
    this.turn = this.pitch = this.vertical = 0;
    this.boost = this.brake = false;
    this.pressed = new Set();
    this.held = new Map();
    this.stick = $('touchStick');
    this.menu = $('touchMenu');
    this.portrait = matchMedia('(orientation: portrait)');
    this.landButton = $('touchLand');
    this.flipButton = $('touchFlip');

    this.bindHold(this.stick, () => this.moveStick(0, 0), event => {
      const box = this.stick.getBoundingClientRect();
      const radius = box.width / 3;
      const x = (event.clientX - box.left - box.width / 2) / radius;
      const y = (event.clientY - box.top - box.height / 2) / radius;
      const limit = Math.max(1, Math.hypot(x, y));
      this.moveStick(x / limit, y / limit, radius);
    });
    for (const [id, action] of [['touchBoost', 'boost'], ['touchBrake', 'brake']]) {
      this.bindHold($(id), down => { this[action] = down; });
    }
    this.landButton.addEventListener('click', () => this.command('Space2'));
    this.flipButton.addEventListener('click', () => this.command('KeyQ'));
    $('touchMenuOpen').addEventListener('click', () => {
      if (!this.canFly) return;
      this.reset();
      $('touchJournal').disabled = !game.places.journal;
      this.menu.showModal();
    });
    this.menu.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      this.menu.close();
      if (button.id === 'touchJournal') game.places.journal?.toggle(true);
      else if (button.dataset.command) this.command(button.dataset.command);
    });
    this.portrait.addEventListener('change', () => {
      this.reset();
      if (this.portrait.matches && this.menu.open) this.menu.close();
    });
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('pagehide', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });
  }

  get suspended() { return this.portrait.matches || document.hidden || this.menu.open; }
  get canFly() { return this.enabled && !this.suspended && !this.game.paused; }

  bindHold(element, change, move) {
    const release = () => {
      this.held.delete(element);
      element.classList.remove('held');
      change(false);
    };
    element.addEventListener('pointerdown', event => {
      if (!this.canFly || this.held.has(element)) return;
      event.preventDefault();
      element.setPointerCapture(event.pointerId);
      this.held.set(element, { id: event.pointerId, release });
      element.classList.add('held');
      change(true);
      move?.(event);
    });
    if (move) element.addEventListener('pointermove', event => {
      if (this.held.get(element)?.id === event.pointerId) move(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      element.addEventListener(type, event => {
        if (this.held.get(element)?.id === event.pointerId) release();
      });
    }
    element.addEventListener('contextmenu', event => event.preventDefault());
  }

  moveStick(x, y, radius = 0) {
    this.turn = x;
    this.vertical = y;
    this.pitch = this.invert ? -y : y; // push forward to dive, pull back to climb
    this.stick.style.setProperty('--stick-x', x * radius + 'px');
    this.stick.style.setProperty('--stick-y', y * radius + 'px');
  }

  reset() {
    for (const [element, { id, release }] of this.held) {
      if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
      release();
    }
    this.pressed.clear();
  }

  command(code) { if (this.canFly) this.pressed.add(code); }
  take(code) { return this.pressed.delete(code); }

  update() {
    this.pitch = this.invert ? -this.vertical : this.vertical;
  }

  showActions(landing, zone, trick) {
    const landed = landing.landed;
    const canLand = landing.state === 'fly' && !!zone;
    const landAction = landed ? 'takeoff' : canLand ? 'land' : '';
    if (this.landAction !== landAction) {
      this.landAction = landAction;
      this.landButton.hidden = !landAction;
      this.landButton.children[0].hidden = landed;
      this.landButton.children[1].hidden = !landed;
    }
    const hideFlip = !trick.unlocked;
    if (this.flipButton.hidden !== hideFlip) this.flipButton.hidden = hideFlip;
    const cooling = trick.active || trick.cool > 0 || landing.busy;
    if (this.flipButton.disabled !== cooling) this.flipButton.disabled = cooling;
  }
}
