// One rule for the floating windows (UI analysis round 2, F8).
//
// The settings menu hangs under the top bar on the end side (256 px wide, 12 px from the edge → it starts 268 px from
// the edge). The drawer stands beside the rail on the start side and ends 380 px from that edge (12 + 80 + 288).
// The map strip between the two is  width − 380 − 268:
//    768 px window → 120 px   (the three surfaces cover the village and the minimap: the finding in F8)
//   1024 px window → 376 px   (more than the drawer itself is wide)
//   1440 px window → 792 px
// From 1024 px both may stay open side by side. Below that — and on phones, where the sheet and the menu lie over each
// other — the one opened last closes the other.
// The person and place cards sit in the SAME column as the settings menu (end side, above the minimap) at every
// width, so those two never share the screen, on a wide desktop either.
export const SIDE_BY_SIDE_MIN = 1024;
export const SIDE_BY_SIDE_QUERY = `(min-width: ${SIDE_BY_SIDE_MIN}px)`;

/** Must the settings menu close, given what else is open? `roomy`: the window is at least SIDE_BY_SIDE_MIN wide. */
export const settingsMustClose = (open: { drawer: boolean; card: boolean }, roomy: boolean) =>
  open.card || (open.drawer && !roomy);

/** Must the drawer close when the settings menu opens? */
export const drawerMustClose = (roomy: boolean) => !roomy;
