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

// Scrolling changes the active topic at two boundaries. Visitors can also
// pick one directly without the next animation frame undoing their choice.
const spotlight = document.querySelector('.spotlight');
const topics = [...spotlight.querySelectorAll('.disciplines button')];
const cardFaces = [...spotlight.querySelectorAll('.card-turn')];
function turnCards(direction) {
  cardFaces.forEach((face, i) => {
    const sign = direction * (i % 2 ? -1 : 1);
    const edge = angle => 'perspective(600px) rotateZ(' + sign * 9 + 'deg) rotateY(' + sign * angle + 'deg) scale(.91)';
    const start = getComputedStyle(face).transform;
    face.getAnimations().forEach(animation => animation.cancel());
    // Swap faces edge-on. ScrollTrigger keeps moving the outer card independently.
    face.animate([
      { transform: start, easing: 'cubic-bezier(.45,0,.85,.5)' },
      { transform: edge(90), offset: .5 },
      { transform: edge(-90), offset: .5, easing: 'cubic-bezier(.1,.65,.23,1)' },
      { transform: 'none' }
    ], { duration: 570, delay: i * 24 });
  });
}
function selectTopic(index) {
  const id = topics[index].getAttribute('aria-controls');
  if (spotlight.dataset.topic === id) return;
  const previous = topics.findIndex(button => button.getAttribute('aria-pressed') === 'true');
  if (moving) turnCards(index > previous ? 1 : -1);
  spotlight.dataset.topic = id;
  topics.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index));
    document.getElementById(button.getAttribute('aria-controls')).hidden = i !== index;
  });
}
topics.forEach((button, index) => {
  button.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' && !spotlight.querySelector('.focus-copy:focus-within')) selectTopic(index);
  });
  button.addEventListener('focus', () => selectTopic(index));
  button.addEventListener('click', () => selectTopic(index));
});

function animateExpertise() {
  const cards = spotlight.querySelectorAll('.expertise-card');
  const track = spotlight.parentElement;
  let zone = -1;
  const sequence = gsap.timeline({
    defaults: { ease: 'sine.inOut', duration: 1 },
    scrollTrigger: {
      trigger: track,
      start: () => 'top center-=' + (spotlight.offsetHeight * .2 + 24),
      end: () => 'bottom center+=' + (spotlight.offsetHeight * .2 + 24),
      scrub: .32,
      onUpdate({ progress }) {
        const next = progress < .32 ? 0 : progress < .68 ? 1 : 2;
        if (zone === next || spotlight.querySelector('.focus-copy:focus-within')) return;
        zone = next;
        selectTopic(next);
      }
    }
  });
  // Percentages keep the same paths on phones and large monitors.
  const poses = [
    [[72, 6, -15], [-12, 14, 11], [10, -6, -10], [-62, -12, 15]],
    [[20, 0, -6], [-60, 3, 5], [48, -3, 6], [-18, -2, -6]],
    [[5, 12, 8], [-10, -4, -9], [2, -12, -9], [-54, 4, 8]],
    [[61, 0, -8], [-37, 9, 7], [67, -4, 8], [-10, -5, -5]],
    [[8, 10, 10], [-68, 0, -12], [20, 5, -10], [-56, -9, 11]]
  ];
  poses.forEach((pose, step) => {
    pose.forEach(([xPercent,yPercent,rotation], i) => {
      const values = { xPercent, yPercent, rotation };
      if (!step) sequence.set(cards[i], values, 0);
      else sequence.to(cards[i], values, step - 1);
    });
  });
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
  function leave() {
    if (leaveFollower !== leave) return;
    leaveFollower = null;
    element.classList.remove('tracking');
    gsap.to(follower, { autoAlpha: 0, scale: .72, duration: .14, overwrite: true });
  }
  element.addEventListener('pointerenter', move);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerleave', leave);
  element.addEventListener('pointercancel', leave);
}
for (const link of document.querySelectorAll('.project-image, .collage, .primary [download], .bio [download], .email')) {
  const hint = link.matches('[download], .email');
  const label = link.matches('[download]') ? 'PDF · 2 pages ↓'
    : link.matches('.email') ? 'Write to me ↗'
    : link.matches('.collage') ? 'Explore work ↓' : 'Case study ↗';
  follow(link, cursor, () => {
    cursor.textContent = label;
    cursor.classList.toggle('hint', hint);
  }, event => {
    const x = gsap.utils.clamp(82, innerWidth - 82, event.clientX);
    const offset = hint ? (event.clientY + 60 > innerHeight ? -32 : 32) : 0;
    return { x, y: gsap.utils.clamp(22, innerHeight - 22, event.clientY + offset) };
  });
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
    if (top > 2 * half + 64) y = top - half - 44;
    else if (innerHeight - bottom > 2 * half + 44) y = bottom + half + 24;
    else {
      const row = certificate.getBoundingClientRect();
      y = row.top > innerHeight - row.bottom ? row.top - half - 44 : row.bottom + half + 24;
    }
    return {
      x: gsap.utils.clamp(margin, innerWidth - margin, event.clientX),
      y: gsap.utils.clamp(half + 20, innerHeight - half - 20, y),
      rotation: (event.clientX / innerWidth - .5) * 8
    };
  });
}

function resetPointer() {
  leaveFollower?.();
  dimPortrait();
}
window.addEventListener('blur', resetPointer);
window.addEventListener('scroll', () => {
  if (leaveFollower && document.querySelector('.certificate.tracking')) leaveFollower();
}, { passive: true });
narrow.addEventListener('change', resetPointer);
finePointer.addEventListener('change', resetPointer);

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

function animatePage() {
  const revealAt = (trigger, start = 'top 91%') => ({ trigger, start, once: true });
  if (scrollY < 10 && !location.hash) {
    gsap.from('h1 > span, .intro', {
      y: 12, duration: .65, ease: 'power3.out', stagger: .075, clearProps: 'transform'
    });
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
  animateExpertise();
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
  for (const count of document.querySelectorAll('[data-count]')) {
    const total = Number(count.dataset.count);
    const value = { number: 0 };
    gsap.to(value, {
      number: total, ease: 'power3.out', duration: .96,
      scrollTrigger: revealAt('.stats', 'top 82%'),
      onUpdate: () => { count.textContent = Math.round(value.number); }
    });
  }
  const timeline = document.querySelector('.timeline');
  gsap.fromTo(timeline, { '--timeline': 0 }, {
    '--timeline': 1, ease: 'none',
    scrollTrigger: { trigger: timeline, start: 'top 62%', end: 'bottom 62%', scrub: .28 }
  });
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
}

const belt = document.querySelector('.belt');
belt.append(belt.firstElementChild.cloneNode(true));
function setMotion(enabled) {
  resetPointer();
  const available = window.gsap && window.ScrollTrigger;
  motionButton.hidden = !available;
  moving = Boolean(enabled && available);
  root.classList.toggle('moving', moving);
  if (!moving) document.querySelectorAll('flow-diagram').forEach(flow => flow.pause?.());
  motionButton.setAttribute('aria-pressed', String(!moving));
  motionButton.textContent = moving ? 'Pause motion' : 'Enable motion';
  effects?.revert();
  cardFaces.forEach(face => face.getAnimations().forEach(animation => animation.cancel()));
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
document.fonts.ready.then(refreshLayout);
