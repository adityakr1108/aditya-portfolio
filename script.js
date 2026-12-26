const root = document.documentElement;
const menu = document.querySelector('#menu');
const openMenu = document.querySelector('#open-menu');
const motionButton = document.querySelector('.motion-switch');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const narrow = matchMedia('(max-width: 760px)');
const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit'
});
let smoothScroll;
let effects;
let menuAnimation;
let closing = false;
let moving = false;

// Plain file and static-only previews don't run Cloudflare Pages Functions.
function useBundledResume() {
  for (const link of document.querySelectorAll('a[href="/resume"], a[href="/resume/download"]')) {
    link.href = 'assets/aditya-kumar-cv.pdf';
  }
}
if (location.protocol === 'file:') {
  useBundledResume();
} else if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  fetch('/resume', { method: 'HEAD' }).then(response => {
    if (!response.headers.get('Content-Type')?.startsWith('application/pdf')) useBundledResume();
  }).catch(useBundledResume);
}

function setTime() {
  document.querySelector('#clock').textContent = clock.format(Date.now());
}
setTime();
setInterval(setTime, 15000);

for (const ring of document.querySelectorAll('[data-ring]')) {
  const characters = Array.from(ring.dataset.ring);
  characters.forEach((character, index) => {
    const letter = document.createElement('span');
    letter.textContent = character;
    letter.style.setProperty('--angle', index * 360 / characters.length + 'deg');
    ring.append(letter);
  });
}

for (const label of document.querySelectorAll('#menu nav a')) {
  const clip = document.createElement('span');
  const text = document.createElement('span');
  text.className = 'roll-inner';
  text.textContent = label.textContent;
  text.dataset.title = label.textContent;
  clip.className = 'roll';
  clip.append(text);
  label.replaceChildren(clip);
}

function goTo(target, updateHistory = true) {
  if (updateHistory && location.hash !== '#' + target.id) {
    history.pushState(null, '', '#' + target.id);
  }
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  if (smoothScroll) {
    smoothScroll.resize();
    smoothScroll.scrollTo(target.id === 'top' ? 0 : target, {
      duration: target.id === 'top' ? 1.55 : 1.04,
      offset: target.classList.contains('role') ? -16 : 0,
      easing: t => 1 - Math.pow(1 - t, 4)
    });
  } else {
    target.scrollIntoView({ behavior: moving ? 'smooth' : 'instant' });
  }
}

function markCurrentSection() {
  const links = [...menu.querySelectorAll('nav a')];
  const current = links.filter(link =>
    document.querySelector(link.hash).getBoundingClientRect().top < innerHeight * .45
  ).pop();
  links.forEach(link => {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

openMenu.addEventListener('click', () => {
  resetPointer();
  markCurrentSection();
  smoothScroll?.stop();
  openMenu.setAttribute('aria-expanded', 'true');
  menu.showModal();
  menu.scrollTop = 0;
  if (!moving) return;
  menuAnimation = gsap.timeline({ defaults: { ease: 'power3.out' } })
    .from(menu, { opacity: 0, duration: .19 }, 0)
    .from('.menu-body .header', { yPercent: -100, duration: .35 }, .16)
    .from('.menu-body nav .roll', { yPercent: 105, duration: .32, stagger: .045 }, .17)
    .from('.menu-bottom', { opacity: 0, y: 30, duration: .3 }, .23);
});

function closeMenu(target, afterClose) {
  if (closing || !menu.open) return;
  closing = true;
  function finish() {
    menu.close();
    menuAnimation?.revert();
    menuAnimation = null;
    openMenu.setAttribute('aria-expanded', 'false');
    smoothScroll?.start();
    closing = false;
    if (afterClose) afterClose();
    else if (target) goTo(target);
    else openMenu.focus({ preventScroll: true });
  }
  if (moving) {
    menuAnimation?.progress(1);
    gsap.to(menu, {
      yPercent: 70, opacity: 0, duration: .19, ease: 'power2.out',
      clearProps: 'transform,opacity', onComplete: finish
    });
  } else finish();
}

menu.querySelector('.close-menu').addEventListener('click', () => closeMenu());
menu.addEventListener('cancel', event => {
  event.preventDefault();
  closeMenu();
});
document.querySelectorAll('a[href^="#"]:not([href="#contact"])').forEach(link => {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.querySelector(link.hash);
    if (!target) return;
    event.preventDefault();
    if (menu.open) closeMenu(target);
    else goTo(target);
  });
});
window.addEventListener('popstate', () => {
  const target = document.getElementById(location.hash.slice(1)) || document.body;
  if (menu.open) closeMenu();
  smoothScroll?.scrollTo(target, { immediate: true });
});

const spotlight = document.querySelector('.spotlight');
const topics = [...spotlight.querySelectorAll('.disciplines button')];
const cards = [...spotlight.querySelectorAll('.expertise-card')];
// Each set is ordered clockwise from the top left.
const webScreens = [
  { title: 'Plant Gallery', detail: 'Built search and filters', src: 'assets/expertise/plant-gallery.png', href: 'https://littlegarden.adityakr1108.tech/gallery' },
  { title: 'Classic Catalog', detail: 'Built product filters', src: 'assets/expertise/classic-catalog.jpg', href: 'https://marketwalk.adityakr1108.tech/shop?category=Grocery' },
  { title: 'Plant Quiz', detail: 'Added instant feedback', src: 'assets/expertise/plant-quiz.png', href: 'https://littlegarden.adityakr1108.tech/quiz?garden=antioxidant-garden' },
  { title: 'iGEM 2024', detail: 'Led web development', src: 'assets/igem-wiki.webp', href: 'https://2024.igem.wiki/iiser-kolkata/' }
];

// Each moving card has a different face for each specialty. Keep images
// loaded so reversing a scroll can reveal the previous face immediately.
const faces = cards.map((card, i) => {
  const backend = {
    href: card.href, title: card.querySelector('span').textContent,
    detail: card.querySelector('small').textContent, image: card.querySelector('img')
  };
  const next = (i + 1) % cards.length;
  const screen = pipelineScreens[next];
  const pipeline = new Image();
  pipeline.src = screen.src;
  pipeline.alt = '';
  const data = { ...screen, image: pipeline, href: screen.src, screen: next };
  const web = webScreens[(i + 2) % cards.length];
  const image = new Image();
  image.src = web.src;
  image.alt = '';
  card.append(pipeline, image);
  return [backend, data, { ...web, image }];
});

function selectTopic(index) {
  const id = topics[index].getAttribute('aria-controls');
  if (spotlight.dataset.topic === id) return;
  spotlight.dataset.topic = id;
  topics.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index));
    document.getElementById(button.getAttribute('aria-controls')).hidden = i !== index;
  });
  cards.forEach((card, i) => {
    const face = faces[i][index];
    card.prepend(face.image);
    card.href = face.href;
    if (face.screen !== undefined) {
      card.dataset.pipeline = face.screen;
      card.setAttribute('aria-haspopup', 'dialog');
    } else {
      delete card.dataset.pipeline;
      card.removeAttribute('aria-haspopup');
    }
    card.querySelector('span').textContent = face.title;
    card.querySelector('small').textContent = face.detail;
  });
}

// Clockwise from the top left. A fractional step travels along a single
// edge, so reversing the scroll retraces the same path through the corners.
function cardPose(position, width, height, w, h) {
  const edge = Math.floor(position) % 4;
  const t = position % 1;
  const horizontal = edge % 2 === 0;
  const side = edge < 2 ? 1 : -1;
  const travel = 2 * t * t * (3 - 2 * t) - 1;
  const turn = Math.min(1, Math.sin(Math.PI * t) * 2.1);
  const ease = turn * turn * (3 - 2 * turn);
  const dx = width * .5 - w / 2;
  const dy = height * .46 - h / 2;
  // Leave the middle clear while the wide edges pass the headings.
  const scale = 1 - ease * (horizontal ? Math.max(.08, 1 - height * .20 / h) : .17);
  const tilt = horizontal ? 0 : ease * 30;
  const outerX = Math.max(dx, width * .495 - w * .415 * Math.cos(tilt * Math.PI / 180));
  const outerY = Math.max(dy, height * .365);
  const x = horizontal ? travel * dx : dx + (outerX - dx) * ease;
  const y = horizontal ? -dy - (outerY - dy) * ease : travel * dy;
  return {
    x: (width - w) / 2 + side * x,
    y: (height - h) / 2 + side * y,
    rotation: (horizontal ? 7 : -7) * travel * (1 - ease),
    tilt: side * tilt, scale
  };
}

let moveCards;
topics.forEach((button, index) => {
  button.addEventListener('click', () => {
    if (moving && moveCards) moveCards(index);
    else selectTopic(index);
  });
});

function animateExpertise(mobile = false) {
  const track = spotlight.parentElement;
  const playhead = { step: Math.max(0, topics.findIndex(button => button.getAttribute('aria-pressed') === 'true')) };
  const focusWithin = () => !mobile && spotlight.querySelector('.focus-copy:focus-within');
  let dimensions;
  function render() {
    const step = playhead.step;
    if (focusWithin()) return;
    const topic = Math.round(step);
    selectTopic(topic);
    if (mobile) {
      // Swap faces when the cards are edge-on, and reverse the same flip on upward scroll.
      const tilt = (step - topic) * 180;
      const lift = -8 * Math.sin(Math.PI * (step % 1));
      cards.forEach(card => {
        card.style.transform = `perspective(720px) translateY(${lift}px) rotateY(${tilt}deg)`;
      });
      return;
    }
    cards.forEach((card, i) => {
      const { x, y, rotation, tilt, scale } = cardPose(i + step, ...dimensions);
      card.style.transform = `translate3d(${x}px,${y}px,0) rotate(${rotation}deg) rotateY(${tilt}deg) scale(${scale})`;
    });
  }
  function measure() {
    dimensions = [spotlight.clientWidth, spotlight.clientHeight,
      cards[0].offsetWidth, cards[0].offsetHeight];
    render();
  }
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(spotlight);
  observer.observe(cards[0]);

  const scrub = mobile ? null : gsap.quickTo(playhead, 'step', { duration: .38, ease: 'power2.out', onUpdate: render });
  let selectedAt = null;
  const pinOffset = () => track.offsetHeight > spotlight.offsetHeight + 48 ? spotlight.offsetHeight / 2 + 24 : 0;
  const sequence = ScrollTrigger.create({
    trigger: track,
    pin: mobile,
    start: () => mobile ? 'top top' : 'top center-=' + pinOffset(),
    end: () => mobile ? '+=' + Math.round(Math.max(640, track.offsetHeight * 1.25)) : 'bottom center+=' + pinOffset(),
    onUpdate({ progress }) {
      if (focusWithin()) return;
      // A layout refresh or a fractional scroll correction isn't a new selection.
      if (selectedAt !== null && Math.abs(scrollY - selectedAt) < 5) return;
      selectedAt = null;
      if (mobile) {
        // Give each specialty time to read, including Interactive Web before unpinning.
        const pipeline = gsap.utils.clamp(0, 1, (progress - .15) / .16);
        const web = gsap.utils.clamp(0, 1, (progress - .49) / .16);
        playhead.step = pipeline + web;
        render();
        return;
      }
      // Short holds make each corner arrangement easy to see.
      const step = Math.min(1, Math.floor(progress * 2));
      const fraction = gsap.utils.clamp(0, 1, (progress * 2 - step - .1) / .8);
      scrub(step + fraction, playhead.step);
    }
  });
  moveCards = index => {
    // Within the pinned section, line up the next scroll with the chosen face.
    // Outside it, leave the visible page where it is.
    let y = scrollY;
    if (sequence.isActive && (mobile || pinOffset())) {
      const stops = mobile ? [.07, .40, .78] : [.035, .5, .965];
      y = Math.round(sequence.start + (sequence.end - sequence.start) * stops[index]);
    }
    selectedAt = y;
    if (smoothScroll) smoothScroll.scrollTo(y, { immediate: true });
    else window.scrollTo(0, y);
    scrub?.tween.pause();
    playhead.step = index;
    render();
    cards.forEach((card, i) => {
      card.animate([
        { scale: '.95', opacity: .65 },
        { scale: '1', opacity: 1 }
      ], { duration: 280, delay: i * 26, easing: 'ease-out', fill: 'backwards' });
    });
  };
  return () => {
    observer.disconnect();
    scrub?.tween.kill();
    moveCards = undefined;
    cards.forEach(card => card.style.removeProperty('transform'));
  };
}

// Keep touch, keyboard and reduced-motion navigation independent of the pointer.
const portrait = document.querySelector('.portrait');
const cursor = document.querySelector('#cursor');
const proof = document.querySelector('.proof');
const canTrack = event => moving && finePointer.matches && !narrow.matches && event.pointerType === 'mouse';

function illuminate(event) {
  if (!canTrack(event)) return;
  const box = portrait.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width - .5;
  const y = (event.clientY - box.top) / box.height - .5;
  // The light follows the pointer more closely than the headshot.
  portrait.style.setProperty('--px', x * 92 + '%');
  portrait.style.setProperty('--py', y * 100 + '%');
  portrait.style.setProperty('--shift-x', x * 2.6 + '%');
  portrait.style.setProperty('--shift-y', y * 1.8 + '%');
  portrait.classList.add('tracking');
}
function dimPortrait() {
  portrait.classList.remove('tracking');
}
portrait.addEventListener('pointerenter', illuminate);
portrait.addEventListener('pointermove', illuminate);
portrait.addEventListener('pointerleave', dimPortrait);
portrait.addEventListener('pointercancel', dimPortrait);

// Use one follower per effect and retire it when the pointer leaves the link.
let leaveFollower;
function follow(element, follower, prepare, destination) {
  function move(event) {
    if (!canTrack(event)) return;
    if (leaveFollower !== leave) {
      leaveFollower?.();
      prepare();
      leaveFollower = leave;
      element.classList.add('tracking');
      gsap.killTweensOf(follower);
      gsap.set(follower, { ...destination(event), xPercent: -50, yPercent: -50, scale: .72 });
      gsap.to(follower, { autoAlpha: 1, scale: 1, duration: .2, ease: 'power2.out' });
    } else {
      gsap.to(follower, { ...destination(event), duration: .12, overwrite: 'auto', ease: 'power2.out' });
    }
  }
  function leave(immediate = false) {
    if (leaveFollower !== leave) return;
    leaveFollower = null;
    element.classList.remove('tracking');
    gsap.killTweensOf(follower);
    if (immediate === true) gsap.set(follower, { autoAlpha: 0 });
    else gsap.to(follower, { autoAlpha: 0, scale: .72, duration: .12 });
  }
  // Scrolling can move a target under a stationary mouse. Only real motion starts a label.
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerleave', leave);
  element.addEventListener('pointercancel', leave);
}
for (const link of document.querySelectorAll('.project-image, .collage')) {
  follow(link, cursor, () => {
    cursor.textContent = link.matches('.collage') ? 'Explore work ↓' : 'Case study ↗';
  }, event => ({
    x: gsap.utils.clamp(82, innerWidth - 82, event.clientX),
    y: gsap.utils.clamp(22, innerHeight - 22, event.clientY)
  }));
}

const certificates = document.querySelectorAll('.certificate');
for (const certificate of certificates) {
  if (certificate.classList.contains('featured-award')) continue;
  follow(certificate, proof, () => {
    const copy = certificate.querySelector('img').cloneNode();
    copy.loading = 'eager';
    proof.replaceChildren(copy);
  }, event => {
    // Keep the whole list readable when there's room above or below it.
    const top = certificates[0].getBoundingClientRect().top;
    const bottom = certificates[certificates.length - 1].getBoundingClientRect().bottom;
    const half = proof.offsetHeight / 2;
    const margin = proof.offsetWidth / 2 + 20;
    let y;
    let x = gsap.utils.clamp(margin, innerWidth - margin, event.clientX);
    if (top > 2 * half + 64) y = top - half - 44;
    else if (innerHeight - bottom > 2 * half + 44) y = bottom + half + 24;
    else {
      const row = certificate.getBoundingClientRect();
      y = row.top > innerHeight - row.bottom ? row.top - half - 44 : row.bottom + half + 24;
      // Keep the center column of credential titles clear on short screens.
      x = event.clientX < innerWidth / 2 ? innerWidth - margin : margin;
    }
    return {
      x,
      y: gsap.utils.clamp(half + 20, innerHeight - half - 20, y),
      rotation: (event.clientX / innerWidth - .5) * 8
    };
  });
}

function resetPointer() {
  leaveFollower?.(true);
  dimPortrait();
}
window.addEventListener('blur', resetPointer);
window.addEventListener('scroll', resetPointer, { passive: true });
window.addEventListener('wheel', resetPointer, { passive: true });
document.addEventListener('visibilitychange', resetPointer);
narrow.addEventListener('change', resetPointer);
finePointer.addEventListener('change', resetPointer);

// Wait for deliberate upward travel so a trackpad bounce cannot flash the bar.
const quickNav = document.querySelector('.quick-nav');
const quickLinks = [...quickNav.querySelectorAll('a')].slice(1);
const quickSections = quickLinks.map(link => document.querySelector(link.hash));
let lastY = scrollY;
let navTimer;
function retireNav() {
  clearTimeout(navTimer);
  navTimer = setTimeout(() => {
    if (!quickNav.matches(':hover, :focus-within')) quickNav.hidden = true;
  }, 2600);
}
quickNav.addEventListener('pointerleave', retireNav);
quickNav.addEventListener('focusout', retireNav);
function updateNavigation() {
  const delta = scrollY - lastY;
  if (Math.abs(delta) < 18 && scrollY > 0) return;
  lastY = scrollY;
  if (quickNav.matches(':focus-within')) return;
  quickNav.hidden = delta > 0 || quickSections[0].getBoundingClientRect().top > 0;
  if (quickNav.hidden) return;
  retireNav();
  const active = quickSections.findIndex(section => {
    const rect = section.getBoundingClientRect();
    return rect.top < innerHeight * .4 && rect.bottom > innerHeight * .4;
  });
  quickLinks.forEach((link,i) => {
    if (active === i) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', updateNavigation, { passive: true });

const copyEmail = document.getElementById('copy-email');
const emailLink = document.querySelector('.email');
copyEmail.hidden = false;
let copyTimer;
copyEmail.addEventListener('click', async () => {
  clearTimeout(copyTimer);
  const address = emailLink.getAttribute('href').slice('mailto:'.length);
  try {
    await navigator.clipboard.writeText(address);
    copyEmail.textContent = 'Copied ✓';
  } catch {
    const range = document.createRange();
    range.setStart(emailLink.firstChild, 0);
    range.setEnd(emailLink.firstChild, address.length);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    copyEmail.textContent = 'Email selected';
  }
  copyTimer = setTimeout(() => { copyEmail.textContent = 'Copy email'; }, 2100);
});

function refreshLayout() {
  smoothScroll?.resize();
  if (moving) ScrollTrigger.refresh();
}
document.querySelectorAll('details').forEach(detail => {
  detail.addEventListener('toggle', () => {
    refreshLayout();
    if (moving && detail.open) {
      gsap.fromTo(detail.lastElementChild, { y: 8, opacity: 0 }, {
        y: 0, opacity: 1, duration: .24, clearProps: 'opacity,transform', overwrite: true
      });
    }
  });
});

let impactShown = false;
const nameHeading = document.querySelector('#name');
const period = nameHeading.querySelector('.name-period');
let nameAnimations = [];
function finishName() {
  nameAnimations.forEach(animation => animation.cancel());
  nameAnimations = [];
  nameHeading.classList.remove('name-reveal');
  for (const letter of nameHeading.querySelectorAll('.letter')) letter.replaceWith(letter.textContent);
  nameHeading.normalize();
}
function revealName() {
  if (!moving || nameAnimations.length) return;
  nameHeading.classList.add('name-reveal');
  // Keep the original word spacing and restore the unsplit text after the entrance.
  const walker = document.createTreeWalker(nameHeading, NodeFilter.SHOW_TEXT);
  const parts = [];
  const range = document.createRange();
  const size = parseFloat(getComputedStyle(nameHeading).fontSize);
  while (walker.nextNode()) {
    const part = walker.currentNode;
    if (!part.data.trim()) continue;
    // Measure before splitting so the font's pair kerning survives inline blocks.
    const widths = Array.from(part.data, (_, i) => {
      range.setStart(part, i);
      range.setEnd(part, i + 1);
      return range.getBoundingClientRect().width / size;
    });
    parts.push({ part, widths });
  }
  let index = 0;
  for (const { part, widths } of parts) {
    part.replaceWith(...Array.from(part.data, (character, i) => {
      const letter = document.createElement('i');
      letter.className = 'letter';
      letter.textContent = character;
      letter.style.width = widths[i] + 'em';
      const delay = index * 68 + (index >= 6 ? 105 : 0);
      index++;
      nameAnimations.push(letter.animate([
        { opacity: 0, transform: 'translateY(.24em) rotate(5deg)', backgroundPositionX: '100%', color: '#ff754d' },
        { opacity: 1, offset: .22, backgroundPositionX: '90%', color: '#ff926a' },
        { transform: 'none', offset: .8, color: 'transparent' },
        { opacity: 1, transform: 'none', backgroundPositionX: '0%', color: 'transparent' }
      ], { duration: 860, delay, fill: 'both', easing: 'cubic-bezier(.28,.58,.28,1)' }));
      return letter;
    }));
  }
  const landing = period.animate([
    { opacity: 0, transform: 'translateY(-.5em) scale(.5)' },
    { opacity: 1, transform: 'scale(1.1,.87)', offset: .58 },
    { transform: 'translateY(-.05em)', offset: .78 },
    { opacity: 1, transform: 'none' }
  ], { delay: 1150, duration: 520, fill: 'both', easing: 'ease-out' });
  nameAnimations.push(landing);
  landing.onfinish = finishName;
}
period.onclick = revealName;
function animatePage() {
  const revealAt = (trigger, start = 'top 91%') => ({ trigger, start, once: true });
  if (scrollY < 10 && !location.hash) {
    gsap.from('.intro', { y: 12, duration: .65, ease: 'power3.out', clearProps: 'transform' });
  }
  gsap.fromTo('.tiles', { yPercent: -3 }, {
    yPercent: 3, ease: 'none',
    scrollTrigger: { trigger: '.collage', start: 'top bottom', end: 'bottom top', scrub: .45 }
  });
  for (const section of document.querySelectorAll('.divider, .project-grid, .toolkit, .awards > *, .contact .orbit')) {
    gsap.from(section, {
      scrollTrigger: revealAt(section), opacity: 0, y: 36, ease: 'power3.out',
      duration: .68, clearProps: 'transform,opacity'
    });
  }
  for (const group of document.querySelectorAll('.role, .stats, .certificates, .disciplines')) {
    gsap.from(group.children, {
      scrollTrigger: revealAt(group), opacity: 0, y: 25, duration: .5,
      ease: 'power2.out', stagger: .115, clearProps: 'transform,opacity'
    });
  }
  const expertiseMotion = gsap.matchMedia();
  expertiseMotion.add('(width > 760px)', () => animateExpertise());
  expertiseMotion.add('(max-width: 760px)', () => animateExpertise(true));
  for (const line of document.querySelectorAll('.write')) {
    gsap.fromTo(line, { clipPath: 'inset(0 100% 0 0)' }, {
      scrollTrigger: revealAt(line), clipPath: 'inset(0 -4% 0 0)',
      duration: .68, delay: line.matches('.story-heading span:nth-of-type(2)') ? .12 : 0,
      ease: 'power2.out', clearProps: 'clipPath'
    });
  }
  gsap.fromTo('.glass', { yPercent: 8 }, {
    scrollTrigger: { trigger: '.story', start: 'top bottom', end: 'bottom top', scrub: .45 },
    yPercent: -8, ease: 'none'
  });
  if (!impactShown) for (const count of document.querySelectorAll('[data-count]')) {
    const total = Number(count.dataset.count);
    const value = { number: 0 };
    gsap.to(value, {
      number: total, ease: 'power3.out', duration: .96,
      scrollTrigger: revealAt('.stats', 'top 82%'),
      onComplete: () => { impactShown = true; },
      onUpdate: () => { count.textContent = Math.round(value.number); }
    });
  }
  // Showcase adds the decorative cut markers after the main script starts.
  // Animating the role's inherited value also covers markers added later.
  for (const role of document.querySelectorAll('.timeline .role + .role')) {
    gsap.fromTo(role, { '--cut': 0 }, {
      '--cut': 1, ease: 'none',
      scrollTrigger: { trigger: role, start: 'top 39%', end: 'top 31%', scrub: true }
    });
  }
  const cycle = document.querySelector('.cycle');
  const swap = gsap.timeline({
    repeat: -1, scrollTrigger: { trigger: cycle, toggleActions: 'play pause resume pause' }
  });
  for (const word of ['Web apps', 'Data', 'Backend']) {
    swap.to(cycle, { opacity: 0, filter: 'blur(5px)', y: -5, duration: .19 }, '+=1.45')
      .set(cycle, { textContent: word, y: 5 })
      .to(cycle, { opacity: 1, filter: 'blur(0px)', y: 0, duration: .2 });
  }
  gsap.from('.contact .email, .contact .pill', {
    scrollTrigger: revealAt('.contact .email'), opacity: 0, y: 24, stagger: .12, duration: .6
  });
  gsap.fromTo('.sun', { yPercent: 38, opacity: .35 }, {
    yPercent: 0, opacity: 1, ease: 'power2.out',
    scrollTrigger: { trigger: 'footer', start: 'top bottom', end: 'bottom bottom', scrub: .45 }
  });
  return () => expertiseMotion.revert();
}

function setMotion(enabled) {
  resetPointer();
  const available = window.gsap && window.ScrollTrigger;
  motionButton.hidden = !available;
  moving = Boolean(enabled && available);
  period.disabled = !moving;
  root.classList.toggle('moving', moving);
  if (!moving) {
    finishName();
    document.querySelectorAll('flow-diagram').forEach(flow => flow.pause?.());
  }
  motionButton.setAttribute('aria-pressed', String(!moving));
  motionButton.textContent = moving ? 'Pause motion' : 'Enable motion';
  effects?.revert();
  smoothScroll?.destroy();
  smoothScroll = null;
  if (!moving) {
    document.querySelectorAll('[data-count]').forEach(count => { count.textContent = count.dataset.count; });
    if (available) {
      gsap.killTweensOf(cursor);
      gsap.set(cursor, { autoAlpha: 0 });
    }
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  if (window.Lenis) {
    smoothScroll = new Lenis({ autoRaf: true, lerp: .115, smoothWheel: true });
    smoothScroll.on('scroll', ScrollTrigger.update);
    if (document.querySelector('dialog[open]')) smoothScroll.stop();
  }
  effects = gsap.context(animatePage);
  refreshLayout();
}
motionButton.addEventListener('click', () => setMotion(!moving));
reducedMotion.addEventListener('change', () => setMotion(!reducedMotion.matches));
setMotion(!reducedMotion.matches);
if (moving) {
  // A project deep link can put the hero off screen for the whole first visit.
  const nameObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    nameObserver.disconnect();
    revealName();
  });
  document.fonts.ready.then(() => nameObserver.observe(nameHeading));
}
document.fonts.ready.then(refreshLayout);
