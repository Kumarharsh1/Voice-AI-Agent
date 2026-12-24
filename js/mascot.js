// Original cartoon caller, drawn in SVG. CSS animates blinking, bobbing and talking.
const PROPS = {
  tie: '<path d="M100 178l-9 9 9 36 9-36z" fill="#ffd166"/>',
  headset: '<path d="M46 92c0-72 108-72 108 0" fill="none" stroke="#222b45" stroke-width="7"/><rect x="38" y="84" width="17" height="32" rx="8" fill="#222b45"/><rect x="145" y="84" width="17" height="32" rx="8" fill="#222b45"/><path d="M47 114q4 28 37 27" fill="none" stroke="#222b45" stroke-width="5"/><circle cx="86" cy="141" r="6" fill="#ff6b6b"/>',
  box: '<g transform="translate(138 170) rotate(8)"><rect width="46" height="40" rx="4" fill="#c99a63"/><path d="M0 14h46M23 0v40" stroke="#8a5d2e" stroke-width="4"/></g>',
  chef: '<path d="M62 52c-24-6-12-40 12-30 8-22 44-22 52 0 24-10 36 24 12 30v10H62z" fill="#fff" stroke="#ccd" stroke-width="2"/>',
  bell: '<g transform="translate(148 180)"><path d="M0 24c0-30 40-30 40 0z" fill="#ffd166"/><rect x="-4" y="24" width="48" height="7" rx="3" fill="#b8860b"/><circle cx="20" cy="1" r="4" fill="#b8860b"/></g>',
  cap: '<path d="M52 58q48-52 96 0z" fill="#222b45"/><rect x="46" y="54" width="108" height="11" rx="5" fill="#222b45"/><circle cx="100" cy="40" r="7" fill="#ffd166"/>',
  none: '',
};

export function mascot({ color, hair, prop, angry }) {
  return `<svg viewBox="0 0 200 230" class="mascot" role="img" aria-label="Cartoon caller">
  <g class="bob">
    <path d="M30 230c4-52 34-66 70-66s66 14 70 66z" fill="${color}"/>
    <rect x="86" y="140" width="28" height="30" rx="12" fill="#f2b891"/>
    <ellipse cx="100" cy="98" rx="52" ry="58" fill="#ffcfa8"/>
    <path d="M48 92c-4-70 108-70 104 0-10-22-24-26-30-36-14 20-46 26-74 36z" fill="${hair}"/>
    <g class="eyes"><ellipse cx="80" cy="102" rx="7" ry="9" fill="#222b45"/><ellipse cx="120" cy="102" rx="7" ry="9" fill="#222b45"/><circle cx="83" cy="99" r="2.5" fill="#fff"/><circle cx="123" cy="99" r="2.5" fill="#fff"/></g>
    <path d="${angry ? 'M68 80l24 9M132 80l-24 9' : 'M70 86q10-7 20 0M110 86q10-7 20 0'}" stroke="${hair}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="66" cy="120" r="8" fill="#ff8f8f" opacity=".45"/><circle cx="134" cy="120" r="8" fill="#ff8f8f" opacity=".45"/>
    <path class="smile" d="${angry ? 'M86 136q14-10 28 0' : 'M85 129q15 14 30 0'}" stroke="#8a2f3b" stroke-width="5" fill="none" stroke-linecap="round"/>
    <ellipse class="mouth" cx="100" cy="134" rx="13" ry="10" fill="#8a2f3b"/>
    ${PROPS[prop] || ''}
  </g></svg>`;
}
