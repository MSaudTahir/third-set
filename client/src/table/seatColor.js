const SEAT_COLORS = ['#f7c828', '#5ec8ff', '#ff7a7a', '#8dff9a', '#d79bff'];

export function seatColor(view, pid) {
  const i = view.order.indexOf(pid);
  return SEAT_COLORS[(i >= 0 ? i : 0) % SEAT_COLORS.length];
}
