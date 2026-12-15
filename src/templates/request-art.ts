const paths = {
  lock: '<rect x="4" y="10" width="16" height="11" rx="1"/><path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 16v2"/><circle cx="12" cy="14.5" r="1.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12h4"/>',
  show: '<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.5"/>',
  hide: '<path d="m4 3 16 18M6.5 6.5A16 16 0 0 0 2 12q6 10 15 5M10 5q7-1 12 7l-2 2.5M9 10a3.5 3.5 0 0 0 5 5"/>',
  send: '<path d="M3 9 21 3l-6 18-4-8-8-4ZM11 13l4-4"/>',
  retry: '<path d="M20 5v6h-6m6 0a8 8 0 1 0-2 7"/>',
  sent: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  expired: '<path d="M5 3h14c0 6-7 7-7 9s7 3 7 9H5c0-6 7-7 7-9S5 9 5 3Z"/>',
  warning: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.2"/>',
};

export function icon(name: keyof typeof paths): string {
  return `<svg class="${name}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}

// Reuse the same dots for each strand and both sides of the form.
function strands(compact: boolean): string {
  const count = compact ? 8 : 13;
  const rows = Array.from({ length: count }, (_, i) => {
    const bend = Math.cos(Math.PI * i / (count - 1));
    const x = Math.round(compact ? 148 - 38 * bend : 267 - 60 * bend);
    const y = compact ? 16 + 13 * i : 384 + 16 * i;
    const start = compact ? 140 + 5 * i : 752 + 8 * i;
    return `<path fill="none" d="M-74 ${start}C${compact ? 34 : 167} ${start} ${compact ? 0 : 42} ${y} ${x} ${y}"/>
      <use href="#dots" x="${x}" y="${y}"/>`;
  });
  return `<symbol preserveAspectRatio="xMinYMid meet" id="${compact ? 'compact' : 'wide'}" viewBox="0 0 ${compact ? '312 180' : '480 860'}">
    <g fill="currentColor" stroke="currentColor" stroke-width="1.5">${rows.join('')}</g></symbol>`;
}

const dots = Array.from({ length: 7 }, (_, i) =>
  `<circle cx="${16 * (i + 1)}" r="${3 - i / 4}" opacity="${(1 - i * 0.13).toFixed(2)}"/>`
);

export const artwork = `
<svg aria-hidden="true" style="position:absolute;width:0;height:0">
  <defs>
    <g id="dots" stroke="none">${dots.join('')}</g>
    ${strands(false)}${strands(true)}
  </defs>
</svg>
<svg aria-hidden="true" class="lines"><use href="#wide"/><use href="#compact"/></svg>
<svg aria-hidden="true" class="lines outgoing"><use href="#wide"/><use href="#compact"/></svg>`;
