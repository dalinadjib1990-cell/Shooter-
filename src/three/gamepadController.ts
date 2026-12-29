/**
 * Android / Desktop OTG Gamepad API Controller
 * - Auto-detects connected controllers via gamepadconnected / gamepaddisconnected + polling
 * - Supports analog Left Stick (move) & Right Stick (camera) with configurable dead zone
 * - Edge-triggered button presses prevent unintended repeat spam
 * - Remappable bindings saved in localStorage
 * - Works simultaneously alongside Mobile Touch Controls (never disables touch!)
 */

export type GamepadAction =
  | 'fire'
  | 'aim'
  | 'jump'
  | 'reloadOrCrouch'
  | 'switchWeapon'
  | 'toggleMode'
  | 'secondary'
  | 'specialCombo'
  | 'sprint'
  | 'resetCam';

export type GamepadBindings = Record<GamepadAction, number>;

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  fire: 7,           // RT
  aim: 6,            // LT
  jump: 0,           // A
  reloadOrCrouch: 1, // B
  switchWeapon: 2,   // X
  toggleMode: 3,     // Y
  secondary: 4,      // LB
  specialCombo: 5,   // RB
  sprint: 10,        // L3
  resetCam: 11,      // R3
};

export const GAMEPAD_ACTION_LABELS_AR: Record<GamepadAction, string> = {
  fire: 'TIR / ضرب',
  aim: 'VISER / دفاع',
  jump: 'قفز (A)',
  reloadOrCrouch: 'تلقيم / انحناء (B)',
  switchWeapon: 'تبديل السلاح (X)',
  toggleMode: 'تبديل الوضع (Y)',
  secondary: 'ثانوي (LB)',
  specialCombo: 'كومبو خاص (RB)',
  sprint: 'جري (L3)',
  resetCam: 'توسيط الكاميرا (R3)',
};

const STORAGE_KEY = 'shooter3d_gamepad_cfg_v1';

export interface GamepadPollResult {
  connected: boolean;
  name: string;
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  held: Partial<Record<GamepadAction, boolean>>;
  justPressed: Partial<Record<GamepadAction, boolean>>;
  justReleased: Partial<Record<GamepadAction, boolean>>;
  lastRawButtonPressed: number | null;
}

export class GamepadController {
  public connected = false;
  public name = '';
  public deadZone = 0.16;
  public bindings: GamepadBindings = { ...DEFAULT_GAMEPAD_BINDINGS };

  private prevButtons: boolean[] = [];
  private readonly onConnectBound: (e: GamepadEvent) => void;
  private readonly onDisconnectBound: (e: GamepadEvent) => void;
  private readonly onStateChange?: (connected: boolean, name: string) => void;

  constructor(onStateChange?: (connected: boolean, name: string) => void) {
    this.onStateChange = onStateChange;
    this.loadConfig();

    this.onConnectBound = (e: GamepadEvent) => {
      this.connected = true;
      this.name = e.gamepad.id || 'وحدة تحكم OTG';
      this.onStateChange?.(true, this.name);
    };
    this.onDisconnectBound = () => {
      this.refreshConnectionState();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this.onConnectBound);
      window.addEventListener('gamepaddisconnected', this.onDisconnectBound);
      this.refreshConnectionState();
    }
  }

  private loadConfig(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { deadZone?: number; bindings?: Partial<GamepadBindings> };
      if (typeof parsed.deadZone === 'number') {
        this.deadZone = Math.max(0.05, Math.min(0.38, parsed.deadZone));
      }
      if (parsed.bindings) {
        this.bindings = { ...DEFAULT_GAMEPAD_BINDINGS, ...parsed.bindings };
      }
    } catch {
      // Ignore malformed storage
    }
  }

  private saveConfig(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ deadZone: this.deadZone, bindings: this.bindings }),
      );
    } catch {
      // Ignore quota errors
    }
  }

  public setDeadZone(dz: number): void {
    this.deadZone = Math.max(0.05, Math.min(0.38, dz));
    this.saveConfig();
  }

  public setBinding(action: GamepadAction, buttonIndex: number): void {
    if (buttonIndex < 0 || buttonIndex > 20) return;
    this.bindings = { ...this.bindings, [action]: buttonIndex };
    this.saveConfig();
  }

  public resetBindings(): void {
    this.bindings = { ...DEFAULT_GAMEPAD_BINDINGS };
    this.deadZone = 0.16;
    this.saveConfig();
  }

  private refreshConnectionState(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      this.connected = false;
      this.name = '';
      return;
    }
    const pads = navigator.getGamepads();
    const active = pads ? Array.from(pads).find((p) => p && p.connected) : undefined;
    const nextConnected = Boolean(active);
    const nextName = active?.id || '';
    if (nextConnected !== this.connected || nextName !== this.name) {
      this.connected = nextConnected;
      this.name = nextName;
      this.onStateChange?.(this.connected, this.name);
    }
  }

  private applyDeadZone(val: number): number {
    const abs = Math.abs(val);
    if (abs < this.deadZone) return 0;
    const scaled = (abs - this.deadZone) / (1 - this.deadZone);
    return Math.sign(val) * Math.min(1, scaled);
  }

  public poll(): GamepadPollResult {
    const empty: GamepadPollResult = {
      connected: false,
      name: '',
      moveX: 0,
      moveY: 0,
      lookX: 0,
      lookY: 0,
      held: {},
      justPressed: {},
      justReleased: {},
      lastRawButtonPressed: null,
    };
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return empty;
    const pads = navigator.getGamepads();
    const pad = pads ? Array.from(pads).find((p) => p && p.connected) : undefined;
    if (!pad) {
      if (this.connected) {
        this.connected = false;
        this.name = '';
        this.prevButtons = [];
        this.onStateChange?.(false, '');
      }
      return empty;
    }
    if (!this.connected || this.name !== pad.id) {
      this.connected = true;
      this.name = pad.id || 'وحدة تحكم OTG';
      this.onStateChange?.(true, this.name);
    }

    const moveX = this.applyDeadZone(pad.axes[0] ?? 0);
    const moveY = this.applyDeadZone(-(pad.axes[1] ?? 0)); // up = +1 forward
    const lookX = this.applyDeadZone(pad.axes[2] ?? 0);
    const lookY = this.applyDeadZone(pad.axes[3] ?? 0);

    const isBtnDown = (idx: number): boolean => {
      const b = pad.buttons[idx];
      if (!b) return false;
      return b.pressed || b.value > 0.4;
    };

    const held: Partial<Record<GamepadAction, boolean>> = {};
    const justPressed: Partial<Record<GamepadAction, boolean>> = {};
    const justReleased: Partial<Record<GamepadAction, boolean>> = {};

    let lastRawButtonPressed: number | null = null;
    for (let i = 0; i < pad.buttons.length; i++) {
      const down = isBtnDown(i);
      const was = Boolean(this.prevButtons[i]);
      if (down && !was) lastRawButtonPressed = i;
    }

    (Object.keys(this.bindings) as GamepadAction[]).forEach((action) => {
      const idx = this.bindings[action];
      const down = isBtnDown(idx);
      const was = Boolean(this.prevButtons[idx]);
      held[action] = down;
      if (down && !was) justPressed[action] = true;
      if (!down && was) justReleased[action] = true;
    });

    this.prevButtons = pad.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.4)));

    return {
      connected: true,
      name: this.name,
      moveX,
      moveY,
      lookX,
      lookY,
      held,
      justPressed,
      justReleased,
      lastRawButtonPressed,
    };
  }

  public dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this.onConnectBound);
      window.removeEventListener('gamepaddisconnected', this.onDisconnectBound);
    }
  }
}
