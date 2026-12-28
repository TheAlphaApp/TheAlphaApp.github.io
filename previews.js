const gates = document.querySelectorAll('[data-count]');
for (const gate of gates) {
  gate.onclick = () => {
    gates.forEach(b => b.setAttribute('aria-pressed', b === gate));
    document.querySelector('#answer').textContent = gate.dataset.count === '42'
      ? '42 runners! That’s six more than the +22 gate.'
      : '36 runners. Try ×3 to get six more.';
  };
}

const glyphs = {
  0:[14,17,17,17,17,17,14], 7:[31,1,2,4,8,8,8],
  9:[14,17,17,15,1,2,12], 3:[30,1,1,14,1,1,30],
  ':':[0,0,1,0,1,0,0], '-':[0,0,0,31,0,0,0]
};
const switches = [...document.querySelectorAll('.clock button')];
function updatePreview() {
  const now = new Date();
  let time = '--:--', caption = 'All alarms off';
  for (let day = 0; day <= 7; day++) {
    const date = new Date(now);
    date.setDate(date.getDate() + day);
    const button = switches[[0,6].includes(date.getDay()) ? 1 : 0];
    if (button.getAttribute('aria-checked') !== 'true') continue;
    date.setHours(...button.dataset.time.split(':').map(Number), 0, 0);
    if (date <= now) continue;
    time = button.dataset.time;
    caption = 'Next alarm · ' + date.toLocaleDateString('en', {weekday:'long'}) + ' at ' + time;
    break;
  }
  const next = document.querySelector('#next');
  if (next.textContent === caption) return;
  next.textContent = caption;
  const display = document.querySelector('.digits');
  display.replaceChildren();
  for (const char of time) {
    const column = document.createElement('span');
    const width = char === ':' ? 1 : 5;
    column.style.gridTemplateColumns = '1fr '.repeat(width);
    for (const row of glyphs[char]) {
      for (let i = width - 1; i >= 0; i--) {
        const dot = document.createElement('i');
        if (row & (1 << i)) dot.className = 'on';
        column.append(dot);
      }
    }
    display.append(column);
  }
}
for (const button of switches) {
  button.onclick = () => {
    button.setAttribute('aria-checked', button.getAttribute('aria-checked') !== 'true');
    updatePreview();
  };
}
updatePreview();
setInterval(updatePreview, 30000);

// Keep the navigation aligned with the section below the sticky header.
const header = document.querySelector('.masthead');
const links = [...header.querySelectorAll('nav a[href^="#"]')];
const sections = links.map(link => document.querySelector(link.hash));
let active = -1;
function updateNavigation() {
  const marker = header.offsetHeight + window.innerHeight * 0.25;
  const index = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
    ? sections.length - 1
    : sections.findLastIndex(section => section.getBoundingClientRect().top <= marker);
  if (index === active) return;
  links[active]?.removeAttribute('aria-current');
  links[index]?.setAttribute('aria-current', 'location');
  active = index;
}
window.addEventListener('scroll', updateNavigation, {passive:true});
window.addEventListener('resize', updateNavigation);
updateNavigation();
