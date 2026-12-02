// Central state machine for the experience.
// Keeps Phase-1 skeleton simple; Phase 3 hooks (materialization timing, aura tint)
// plug into the onEnter callbacks without changing this file's shape.

export const STATE = Object.freeze({
  READY: 'READY',
  SCANNING: 'SCANNING',
  MATERIALIZING: 'MATERIALIZING',
  EXPLORING: 'EXPLORING',
  OUTRO: 'OUTRO',
});

export class StateMachine {
  constructor(handlers = {}) {
    this.current = STATE.READY;
    this.handlers = handlers; // { [STATE.X]: (prev) => void }
  }

  is(state) {
    return this.current === state;
  }

  transition(next) {
    if (this.current === next) return;
    const prev = this.current;
    this.current = next;
    console.log(`[STATE] ${prev} -> ${next}`);
    const fn = this.handlers[next];
    if (typeof fn === 'function') fn(prev);
  }
}
