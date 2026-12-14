// Feste Serverzeit für Messläufe: Der Entwicklungsserver meldet immer denselben Augenblick (Winter, Nacht).
const T = Date.parse("2026-12-11T23:32:00Z");
const D = Date;
class FD extends D {
  constructor(...a) {
    if (a.length) super(...a);
    else super(T);
  }
  static now() {
    return T;
  }
}
globalThis.Date = FD;
