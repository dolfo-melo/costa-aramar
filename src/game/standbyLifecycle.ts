/** Visibility & native activity events converge here; one cold restart per exit. */
export class StandbyLifecycle {
  private state: 'active' | 'standby' | 'restarting' = 'active';
  private nativeStopped = false;
  private resumePending = false;

  constructor(
    private readonly onStandby: () => void,
    private readonly onRestart: () => void,
  ) {}

  background(native = false): void {
    if (native) this.nativeStopped = true;
    if (this.state !== 'active') return;
    this.state = 'standby';
    this.onStandby();
  }

  foreground(visible: boolean, native = false): void {
    if (native) {
      this.nativeStopped = false;
      // Some WebViews suspend JS before delivering an onStop callback. A
      // native resume still forces a clean reset in that case.
      if (this.state === 'active') this.background();
    }
    if (this.state !== 'standby') return;
    this.resumePending = true;
    if (!visible || this.nativeStopped) return;
    this.state = 'restarting';
    this.resumePending = false;
    this.onRestart();
  }

  get isStandby(): boolean { return this.state === 'standby'; }
  get needsResume(): boolean { return this.resumePending; }
}
