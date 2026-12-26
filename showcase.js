// Local, progressively enhanced views. All external links still work in the static HTML.
(() => {
  const projects = [...document.querySelectorAll('[data-project]')];
  const works = [
    {
      field: '3D commerce',
      title: 'Two storefronts, one checkout.',
      problem: 'Shoppers need to move between the 3D mall and the product grid without starting a new cart.',
      challenge: 'A cached price can be out of date by the time a shopper checks out. Both storefronts need the same stock and pricing rules.',
      decision: 'I separated catalog browsing from checkout. Both views can use a cached snapshot, while the Go API checks current prices and inventory before accepting an order.',
      result: 'A customer can switch views without losing the basket. Staff manage one inventory, one set of delivery zones and one order history.'
    },
    {
      field: 'Interactive education',
      title: 'A garden anyone can explore.',
      problem: 'Visitors want to explore instantly, while returning learners want to pick up where they left off.',
      challenge: 'A slow catalog request should never block a guest from exploring, and cached data must stay separate from personal quiz history.',
      decision: 'I separated public plant data from account activity. FastAPI can serve the catalog through Redis or PostgreSQL, while signed-in quiz attempts are saved to the learner’s account.',
      result: 'Guests can visit 40 narrated plant stops without signing in. Learners who sign in can track results by garden and receive them by email.'
    },
    {
      field: 'Simulation & planning',
      title: 'A growing plan before the first purchase.',
      problem: 'Growers need to compare crops, operating costs and growing conditions before buying equipment.',
      challenge: 'Changing one input, such as humidity or nutrient levels, can affect the projected harvest and the financial forecast. The two views need to stay consistent.',
      decision: 'I paired a growth model with side-by-side charts and a financial planner. Growers can adjust inputs, compare scenarios and export a daily schedule to their calendar.',
      result: 'One interface brings together ten crop types, growth estimates, break-even timing and five-year profit projections. An offline backup keeps plans available without a connection.'
    },
    {
      field: 'LinkedIn publishing',
      title: 'From a personal scheduler to a private writing workspace.',
      problem: 'I wanted to invite other writers to use my drafting tools while giving each person control over what reaches their LinkedIn profile.',
      challenge: 'Two tabs can show different versions of a draft. A double click or a lost response from LinkedIn can also lead to a duplicate post.',
      decision: 'I gave each draft a version number. When a writer clicks Publish now, a single database update checks the account and version, then marks the draft as sending. Only the request that succeeds can send the post.',
      result: 'An outdated preview cannot publish over a newer edit. If LinkedIn never confirms delivery, Studio asks the writer to check their profile before trying again.'
    }
  ];
  const titleOf = item => item.querySelector('h3, .face strong').textContent;
  const number = n => String(n).padStart(2, '0');
  const viewer = document.getElementById('viewer');
  const content = viewer.querySelector('.viewer-content');
  const count = viewer.querySelector('.viewer-counter');
  let activeProject = 0;
  let viewerKind, viewerIndex, opener;

  function enter(element) {
    if (!moving) return;
    element.animate([
      { opacity: .25, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'none' }
    ], { duration: 360, easing: 'cubic-bezier(.18,.76,.21,1)' });
  }

  function openView(kind,index,trigger) {
    opener = trigger;
    viewerKind = kind;
    resetPointer();
    document.querySelectorAll('flow-diagram').forEach(flow => flow.pause());
    release();
    smoothScroll?.stop();
    viewer.showModal();
    renderView(index);
  }
  function renderView(index) {
    const isProject = viewerKind === 'project';
    const isPipeline = viewerKind === 'pipeline';
    const items = isProject ? projects : isPipeline ? pipelineScreens : certificates;
    viewerIndex = (index + items.length) % items.length;
    const label = isProject ? 'Case study' : isPipeline ? 'Pipeline' : 'Certificate';
    count.textContent = label + '   /   ' + number(viewerIndex + 1) + ' of ' + number(items.length);
    viewer.classList.toggle('gallery-view', !isProject);
    viewer.classList.toggle('pipeline-view', isPipeline);
    if (isProject) renderCase(items[viewerIndex], works[viewerIndex]);
    else renderGallery(items[viewerIndex], isPipeline);
    viewer.scrollTop = 0;
    enter(content);
  }
  viewer.querySelector('.previous').onclick = () => renderView(viewerIndex - 1);
  viewer.querySelector('.next').onclick = () => renderView(viewerIndex + 1);
  viewer.querySelector('.dismiss').onclick = () => viewer.close();
  document.querySelectorAll('.pipeline-open').forEach(button => {
    button.onclick = () => openView('pipeline', 0, button);
  });
  cards.forEach(card => card.addEventListener('click', event => {
    if (!card.hasAttribute('data-pipeline')) return;
    event.preventDefault();
    openView('pipeline', Number(card.dataset.pipeline), card);
  }));
  viewer.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.target.closest('.zoom-stage')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      renderView(viewerIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  viewer.addEventListener('close', () => {
    release();
    content.replaceChildren();
    smoothScroll?.start();
    opener?.focus({ preventScroll:true });
    refreshLayout();
  });

  function renderCase(article,story) {
    const key = article.dataset.project;
    const screen = article.querySelector('.project-image').cloneNode(true);
    screen.classList.remove('tracking');
    screen.querySelector('img').loading = 'eager';
    const links = article.querySelector('.project-links').cloneNode(true);
    links.querySelector('button').remove();
    content.innerHTML = `
      <div class="case-opening ${key}">
        <div class="case-copy">
          <span class="accent micro">${story.field}</span>
          <h2 id="viewer-title">${titleOf(article)}</h2>
          <p>${story.title}</p>
          <div class="case-problem"><span class="micro accent">The problem</span>${story.problem}</div>
        </div>
      </div>
      <flow-diagram data-flow="${key}"></flow-diagram>
      <div class="case-story">
        <section><h3>Engineering challenge</h3><p>${story.challenge}</p></section>
        <section><h3>My solution</h3><p>${story.decision}</p></section>
        <section><h3>Outcome</h3><p>${story.result}</p></section>
      </div>
      <div class="case-foot">
        <h3>Engineering notes</h3>
        <button class="pill">Next case study <span aria-hidden="true">→</span></button>
      </div>`;
    content.querySelector('.case-opening').append(screen);
    content.querySelector('.case-copy').append(links);
    content.querySelector('.case-foot').after(article.querySelector('.project-notes').cloneNode(true));
    content.querySelector('.case-foot button').onclick = () => {
      viewer.querySelector('.next').focus({ preventScroll:true });
      renderView(viewerIndex+1);
    };
  }

  // A single project is in view, with its technical explanation directly underneath.
  const grid = document.querySelector('.project-grid');
  const selector = document.createElement('div');
  selector.className = 'project-choices';
  selector.style.setProperty('--project-count', projects.length);
  selector.setAttribute('role','group');
  selector.setAttribute('aria-label','Choose a project');
  grid.before(selector);
  const chooser = projects.map((project,i) => {
    const title = titleOf(project);
    const tab = document.createElement('button');
    tab.innerHTML = `<span class="micro">${number(i+1)}</span> ${title}`;
    project.id = 'project-' + project.dataset.project;
    tab.setAttribute('aria-controls',project.id);
    tab.onclick = () => {
      selectProject(i);
      history.replaceState(history.state, '', '#' + project.id);
    };
    selector.append(tab);

    const oldLink = project.querySelector('.project-link');
    const description = document.createElement('div');
    description.className = 'project-copy';
    description.innerHTML = '<span class="micro accent">' + works[i].field + '</span>';
    description.append(project.querySelector('h3'),project.querySelector('.project-summary'),project.querySelector('.tags'));
    const photo = document.createElement('button');
    photo.className = 'project-link';
    photo.setAttribute('aria-label','Open ' + title + ' case study');
    photo.append(oldLink.querySelector('.project-image'));
    oldLink.replaceWith(photo);
    const links = project.querySelector('.project-links');
    const launch = document.createElement('button');
    launch.className = 'pill';
    launch.innerHTML = 'Case study <span aria-hidden="true">↗</span>';
    for (const trigger of [photo,launch]) {
      trigger.setAttribute('aria-haspopup','dialog');
      trigger.onclick = () => openView('project',i,trigger);
    }
    links.prepend(launch);
    description.append(links,project.querySelector('.notes'));
    project.append(description);
    return tab;
  });
  function selectProject(index) {
    activeProject = index;
    chooser.forEach((tab,i) => {
      tab.setAttribute('aria-pressed',String(index===i));
      projects[i].hidden = index!==i;
    });
    selector.style.setProperty('--selected',index);
    const current = projects[index];
    grid.querySelector('flow-diagram')?.remove();
    const diagram = document.createElement('flow-diagram');
    diagram.dataset.flow = current.dataset.project;
    grid.append(diagram);
    enter(current);
    enter(diagram);
    refreshLayout();
  }
  grid.classList.add('explorer');
  function linkedProject() {
    return projects.findIndex(project => '#' + project.id === location.hash);
  }
  selectProject(Math.max(0, linkedProject()));
  window.addEventListener('hashchange', () => {
    const index = linkedProject();
    if (index < 0) return;
    if (index !== activeProject) selectProject(index);
    goTo(document.getElementById('work'), false);
  });

  // Each role uses a public, high-level description of the work.
  const marks = ['pocketful-logo.svg', 'maq.png', 'iiser-kolkata.webp', 'lpu-logo.svg'];
  const examples = ['Backend workflows', 'Data pipeline', 'Research dashboard'];
  const roles = [...document.querySelectorAll('.role')];
  roles.forEach((role,i) => {
    if (i > 0) {
      const cut = document.createElement('span');
      cut.className = 'timeline-cut';
      cut.setAttribute('aria-hidden', 'true');
      role.prepend(cut);
    }
    const rail = document.createElement('div');
    rail.className = 'company-rail';
    const next = roles[i+1] ?? document.querySelector('#work');
    const destination = next.querySelector('h3, h2').textContent.trim();
    rail.innerHTML = `<button type="button" class="company-anchor" aria-label="Next · ${destination}">
      <span class="company-mark">
      <img src="assets/marks/${marks[i]}" loading="lazy" alt="">
      </span><span class="role-jump" aria-hidden="true">↓ ${destination}</span></button>`;
    rail.querySelector('button').onclick = () => goTo(next);
    role.prepend(rail);
    // Constrain the sticky identity to the text row, above the full-width diagram.
    const identity = role.querySelector('.role-identity');
    const sidebar = document.createElement('div');
    sidebar.className = 'role-sidebar';
    identity.before(sidebar);
    sidebar.append(identity);
    if (role.classList.contains('education')) return;
    const details = document.createElement('details');
    details.className = 'role-system';
    details.innerHTML = `<summary>${examples[i]}<span aria-hidden="true"></span></summary>
      <flow-diagram data-flow="${role.id}" data-concept="true"></flow-diagram>`;
    role.append(details);
    details.open = i === 0;
    details.ontoggle = () => {
      const diagram = details.querySelector('flow-diagram');
      if (details.open) enter(diagram);
      else diagram.pause();
      refreshLayout();
    };
  });

  // Highlight the role closest to the reading line, including expanded workflows.
  let currentRole;
  function highlightRole() {
    const line = innerHeight * .35;
    const positions = roles.map(role => role.getBoundingClientRect());
    const active = roles[positions.findIndex(rect => rect.top <= line && rect.bottom > line)];
    roles.forEach((role, i) => {
      const { top, height } = positions[i];
      const progress = Math.min(1, Math.max(0, (line - top) / height));
      if (role.progress !== progress) {
        role.progress = progress;
        role.style.setProperty('--role-progress', progress);
      }
    });
    if (active === currentRole) return;
    currentRole?.classList.remove('is-current');
    active?.classList.add('is-current');
    currentRole = active;
  }
  window.addEventListener('scroll', highlightRole, { passive: true });
  new ResizeObserver(highlightRole).observe(document.querySelector('.timeline'));

  const skills = [
    ['go','Go','Backend','I use Go for brokerage services at Pocketful and the API behind both Market Walk storefronts.','Pocketful','pocketful'],
    ['postgresql','PostgreSQL','Storage','I use PostgreSQL for orders and customer records in The Market Walk and for recurring mandate lookups at Pocketful.','The Market Walk','market'],
    ['redis','Redis','Caching & coordination','I use Redis to cache garden catalog reads and to prevent overlapping jobs from producing duplicate redemption files.','Pocketful','pocketful'],
    ['fastapi','FastAPI','Backend','I built the API for Little Botanists to separate public garden data from quiz attempts and saved learner progress.','Little Botanists','botanists'],
    ['react','React','Interfaces','I built the AeroFarm interface so growers can adjust conditions and compare the results of different scenarios.','AeroFarm','farm'],
    ['threedotjs','Three.js','Interactive 3D','I built walkable spaces for shopping and learning, from mall shelves to narrated plant trails.','Little Botanists','botanists'],
    ['python','Python','Data engineering','I wrote a Python alerting tool that reached on-call engineers through Slack, phone and email when pipeline data needed attention.','MAQ Software','maq'],
    ['docker','Docker','Development tools','I use containers to package application dependencies and make development environments reproducible.','Technical skills','toolkit']
  ];
  const constellation = document.querySelector('.constellation');
  const sky = constellation.querySelector('.sky');
  const skillLink = constellation.querySelector('.skill-story a');
  const list = document.querySelector('.skill-index');
  list.id = 'toolkit';
  const skillButtons = skills.map(([key,name],i) => {
    const button = document.createElement('button');
    const angle = i * 2 * Math.PI / skills.length;
    button.style.left = (50 + Math.sin(angle)*41)+'%';
    button.style.top = (50 - Math.cos(angle)*41)+'%';
    button.setAttribute('aria-label',name);
    button.innerHTML = '<img alt="" src="assets/marks/' + key + '.svg">';
    button.onclick = () => showSkill(i);
    button.onfocus = () => showSkill(i);
    button.onpointerenter = event => { if(event.pointerType==='mouse') showSkill(i); };
    sky.append(button);
    return button;
  });
  function showSkill(index) {
    const [,name,field,story,destination,target] = skills[index];
    sky.style.setProperty('--direction',index*360/skills.length+'deg');
    skillButtons.forEach((button,i) => button.setAttribute('aria-pressed',String(i===index)));
    constellation.querySelector('.skill-story .micro').textContent = field;
    constellation.querySelector('.skill-story h4').textContent = name;
    constellation.querySelector('.skill-story p').textContent = story;
    skillLink.textContent = 'See ' + destination + ' ↗';
    const projectIndex = projects.findIndex(item => item.dataset.project===target);
    skillLink.href = '#' + (projectIndex < 0 ? target : 'work');
    skillLink.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (target === 'toolkit') list.open = true;
      if (projectIndex >= 0 && activeProject!==projectIndex) selectProject(projectIndex);
      goTo(document.querySelector(skillLink.hash));
    };
  }
  constellation.hidden = false;
  showSkill(0);

  // A local, zoomable preview keeps verification a separate, explicit link.
  certificates.forEach((link,i) => {
    link.setAttribute('aria-haspopup','dialog');
    link.setAttribute('aria-label','Preview ' + titleOf(link));
    link.addEventListener('click',event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openView('certificate',i,link);
    });
  });
  function renderGallery(item, isPipeline) {
    const title = isPipeline ? item.title : titleOf(item);
    const issuer = isPipeline ? item.source : item.querySelector('.face span').textContent;
    const kind = isPipeline ? 'Pipeline' : 'Certificate';
    const proofAction = isPipeline ? '' : item.hostname === 'learn.microsoft.com' ? 'Verify at Microsoft' : 'Open original';
    content.innerHTML = `
      <div class="gallery-heading">
        <div><span class="micro accent">${issuer}</span><h2 id="viewer-title">${title}</h2></div>
        ${isPipeline ? '<p class="pipeline-description"></p>' :
          '<a class="pill" target="_blank" rel="noopener">${proofAction} <span aria-hidden="true">↗</span></a>'}
      </div>
      <div class="zoom-stage" tabindex="0" role="region" aria-label="${kind} preview, scroll to pan when zoomed">
        <div class="zoom-canvas"><img alt=""></div>
      </div>
      <div class="zoom-tools">
        <button aria-label="Zoom out">−</button>
        <button aria-label="Reset zoom"></button>
        <button aria-label="Zoom in">+</button>
      </div>`;
    const stage = content.querySelector('.zoom-stage');
    const canvas = stage.firstElementChild;
    const image = canvas.querySelector('img');
    if (isPipeline) {
      image.src = item.src;
      image.alt = title + ' — ' + item.description;
      content.querySelector('.pipeline-description').textContent = item.description;
      const strip = document.createElement('div');
      strip.className = 'pipeline-strip';
      strip.setAttribute('role','group');
      strip.setAttribute('aria-label','Pipeline screens');
      pipelineScreens.forEach((screen,i) => {
        const button = document.createElement('button');
        button.setAttribute('aria-pressed', String(i === viewerIndex));
        button.setAttribute('aria-label', screen.title);
        const thumbnail = new Image();
        thumbnail.src = screen.src;
        thumbnail.alt = '';
        button.append(thumbnail);
        button.onclick = () => {
          renderView(i);
          content.querySelector('.pipeline-strip [aria-pressed=true]').focus({preventScroll:true});
        };
        strip.append(button);
      });
      content.append(strip);
      const original = document.createElement('a');
      original.className = 'text-link original-screen';
      original.href = item.src;
      original.target = '_blank';
      original.rel = 'noopener';
      original.textContent = 'Open full resolution ↗';
      content.append(original);
    } else {
      content.querySelector('.gallery-heading a').href = item.href;
      image.src = item.querySelector('img').src;
      image.alt = title + ' certificate issued to Aditya Kumar';
    }
    const [minus,reset,plus] = content.querySelectorAll('.zoom-tools button');
    let level = 1;
    function zoom(to) {
      const previous = level;
      const centerX = (stage.scrollLeft + stage.clientWidth / 2) / stage.scrollWidth;
      const centerY = (stage.scrollTop + stage.clientHeight / 2) / stage.scrollHeight;
      level = Math.min(3,Math.max(1,to));
      canvas.style.width = canvas.style.height = level*100+'%';
      stage.scrollLeft = centerX * stage.scrollWidth - stage.clientWidth/2;
      stage.scrollTop = centerY * stage.scrollHeight - stage.clientHeight/2;
      if (moving && level !== previous) {
        image.getAnimations().forEach(animation => animation.cancel());
        image.animate([{ transform: 'scale(' + previous / level + ')' }, { transform: 'none' }],
          { duration: 260, easing: 'cubic-bezier(.18,.76,.21,1)' });
      }
      minus.disabled = level===1;
      plus.disabled = level===3;
      reset.textContent = level === 1 ? 'Fit' : Math.round(level*100)+'%';
      image.style.cursor = level===1 ? 'zoom-in':'zoom-out';
    }
    minus.onclick = () => zoom(level-.5);
    plus.onclick = () => zoom(level+.5);
    reset.onclick = () => zoom(1);
    image.onclick = () => zoom(level===1?2:1);
    if (!isPipeline && item.classList.contains('featured-award')) {
      const pages = item.querySelectorAll('.award-pages img');
      const switcher = document.createElement('div');
      switcher.className = 'award-switch';
      switcher.setAttribute('role','group');
      switcher.setAttribute('aria-label','iGEM certificate pages');
      const labels = ['Member certificate','Team award'];
      const tabs = labels.map((label,i) => {
        const button = document.createElement('button');
        button.textContent = label;
        button.setAttribute('aria-pressed',String(i === 0));
        button.onclick = () => {
          image.src = pages[i].src;
          image.alt = i === 0 ? 'iGEM member certificate for Aditya Kumar' : 'iGEM Gold Medal for team IISER Kolkata';
          tabs.forEach(tab => tab.setAttribute('aria-pressed',String(tab === button)));
          zoom(1);
          stage.scrollTo(0,0);
        };
        switcher.append(button);
        return button;
      });
      stage.before(switcher);
    }
    zoom(1);
  }

  // Restrict magnetic movement to actions below the hero.
  let magnet;
  const release = () => {
    if (!magnet) return;
    magnet.style.removeProperty('translate');
    magnet = null;
  };
  document.addEventListener('pointermove',event => {
    const button = event.target.closest('#work .pill, #work .round-action, #about .pill, .contact-actions .pill, #viewer .pill');
    if (button!==magnet) release();
    if (!button || !canTrack(event)) return;
    const rect = button.getBoundingClientRect();
    const dx = (event.clientX-rect.left)/rect.width-.5;
    const dy = (event.clientY-rect.top)/rect.height-.5;
    magnet = button;
    button.style.translate = (dx*12)+'px '+(dy*9)+'px';
  });
  window.addEventListener('blur',release);
  window.addEventListener('scroll',release,{ passive:true });
  document.documentElement.addEventListener('pointerleave',release);
  motionButton.addEventListener('click',release);
  reducedMotion.addEventListener('change',release);
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) document.querySelectorAll('flow-diagram').forEach(flow => flow.pause());
  });

  const meter = document.querySelector('.page-progress');
  const ribbon = meter.querySelector('#wave-ribbon');
  const slider = meter.querySelector('input');
  const preview = meter.querySelector('.chapter-preview');
  const chapters = [...document.querySelectorAll('#menu nav a')].map(link => ({
    target: document.querySelector(link.hash),
    title: link.querySelector('.roll-inner').dataset.title
  }));
  let distance = 0;
  let hovering = false;
  function chapterAt(ratio) {
    const chapter = chapters.findLast(item => item.start <= ratio) ?? chapters[0];
    return chapter.title + ' · ' + Math.round(ratio * 100) + '%';
  }
  function previewAt(ratio) {
    preview.textContent = chapterAt(ratio);
    preview.style.setProperty('--preview', ratio * 100 + '%');
  }
  function measureProgress() {
    const ratio = Math.min(1, Math.max(0, scrollY / (distance || 1)));
    meter.style.setProperty('--position', ratio * 100 + '%');
    meter.style.setProperty('--spin', ratio * 1080 + 'deg');
    if (moving) ribbon.setAttribute('patternTransform', `translate(${-ratio * 576} 0)`);
    slider.value = Math.round(ratio * 1000);
    slider.setAttribute('aria-valuetext', chapterAt(ratio));
    if (!hovering) previewAt(ratio);
  }
  function measureChapters() {
    distance = Math.max(0, root.scrollHeight - innerHeight);
    for (const chapter of chapters) {
      const y = chapter.target.getBoundingClientRect().top + scrollY;
      chapter.start = Math.min(1, Math.max(0, y / (distance || 1)));
    }
    measureProgress();
  }
  meter.hidden = false;
  slider.addEventListener('input', () => {
    const ratio = slider.valueAsNumber / 1000;
    if (smoothScroll) smoothScroll.scrollTo(distance * ratio, { immediate: true });
    else window.scrollTo(0, distance * ratio);
    previewAt(ratio);
  });
  slider.addEventListener('pointermove', event => {
    hovering = event.pointerType === 'mouse';
    if (hovering) previewAt(Math.max(0, Math.min(1, event.clientX / meter.clientWidth)));
  });
  slider.addEventListener('pointerleave', () => { hovering = false; measureProgress(); });
  window.addEventListener('scroll',measureProgress,{ passive:true });
  window.addEventListener('resize',measureChapters);
  new ResizeObserver(measureChapters).observe(document.body);
  refreshLayout();
  measureChapters();
})();
