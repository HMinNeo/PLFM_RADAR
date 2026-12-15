(() => {
  const { parts, routeLabels, sequences, initialParts } = diagramExplorer;
  const partsById = new Map(parts.map((part) => [part.id, part]));
  const elements = Object.fromEntries([
    'drawing-heading', 'drawing-viewport', 'drawing-stage', 'drawing-overlay', 'route-bar', 'route-sequence',
    'zoom-in', 'zoom-out', 'zoom-reset', 'part-panel', 'part-name', 'part-role', 'part-purpose', 'part-picker',
    'part-paths', 'part-note', 'selection-status', 'return-to-diagram'
  ].map((id) => [id, document.getElementById(id)]));
  const image = elements['drawing-stage'].querySelector('img');
  const imageWidth = Number(image.getAttribute('width'));
  const imageHeight = Number(image.getAttribute('height'));
  const narrowLayout = window.matchMedia('(max-width: 880px)');
  const zoomLevels = [1, 1.25, 1.5, 1.75, 2];
  let zoomIndex = 0;
  let activeRoute = 'all';
  let selectedPart = initialParts.all;
  let previewPart = null;
  let routeSteps = [];

  function create(tag, content, className) {
    const element = document.createElement(tag);
    if (content) element.textContent = content;
    if (className) element.className = className;
    return element;
  }

  function button(content, className, onClick) {
    const element = create('button', content, className);
    element.type = 'button';
    element.addEventListener('click', onClick);
    return element;
  }

  function matchesRoute(part) {
    return activeRoute === 'all' || part.paths.some((path) => path.route === activeRoute);
  }

  function label(part) {
    return `${part.name} · ${part.role}`;
  }

  const routeButtons = Object.entries(routeLabels).map(([route, text]) => {
    const control = button(text, 'route-button', () => selectRoute(route));
    control.dataset.route = route;
    return control;
  });
  elements['route-bar'].replaceChildren(...routeButtons);

  const hotspots = parts.map((part) => {
    const spot = button(null, 'diagram-spot', () => selectPart(part.id, { showDetails: true }));
    const [x, y, width, height] = part.box;
    spot.style.left = `${(x + width / 2) / imageWidth * 100}%`;
    spot.style.top = `${(y + height / 2) / imageHeight * 100}%`;
    spot.style.width = `${width / imageWidth * 100}%`;
    spot.style.height = `${height / imageHeight * 100}%`;
    spot.dataset.part = part.id;
    spot.setAttribute('aria-label', label(part));
    spot.title = label(part);
    spot.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') showPreview(part.id);
    });
    spot.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse') clearPreview(part.id);
    });
    spot.addEventListener('focus', () => showPreview(part.id));
    spot.addEventListener('blur', () => clearPreview(part.id));
    return spot;
  });
  elements['drawing-overlay'].replaceChildren(...hotspots);

  function showPreview(id) {
    if (previewPart === id || id === selectedPart) return;
    previewPart = id;
    updateSelection();
  }

  function clearPreview(id) {
    if (previewPart !== id) return;
    previewPart = null;
    updateSelection();
  }

  function selectRoute(route) {
    if (route === activeRoute) return;
    activeRoute = route;
    if (route !== 'all') selectedPart = initialParts[route];
    previewPart = null;
    updateRoute();
    updateSelection();
    reveal(selectedPart);
    announceSelection();
  }

  function selectPart(id, { showDetails = false, restoreFocus = false } = {}) {
    if (!matchesRoute(partsById.get(id))) {
      activeRoute = 'all';
      updateRoute();
    }
    selectedPart = id;
    previewPart = null;
    updateSelection();
    reveal(id);
    announceSelection();

    if (restoreFocus) elements['part-picker'].focus({ preventScroll: true });
    if (showDetails && narrowLayout.matches) elements['part-panel'].scrollIntoView({ block: 'start' });
  }

  function updateRoute() {
    routeButtons.forEach((control) => control.setAttribute('aria-pressed', String(control.dataset.route === activeRoute)));
    for (const [index, part] of parts.entries()) hotspots[index].hidden = !matchesRoute(part);
    elements['part-picker'].replaceChildren(...parts.filter(matchesRoute).map((part) => new Option(label(part), part.id)));

    routeSteps = [];
    const sequence = sequences[activeRoute] ?? [];
    const steps = [];
    for (const id of sequence) {
      if (steps.length) {
        const arrow = create('span', '→');
        arrow.setAttribute('aria-hidden', 'true');
        steps.push(arrow);
      }
      const part = partsById.get(id);
      const control = button(part.name, null, () => selectPart(id, { showDetails: true }));
      control.dataset.part = id;
      control.setAttribute('aria-label', label(part));
      steps.push(control);
      routeSteps.push(control);
    }
    elements['route-sequence'].replaceChildren(...steps);
    elements['route-sequence'].hidden = steps.length === 0;
  }

  function announceSelection() {
    elements['selection-status'].textContent = `Đã chọn ${label(partsById.get(selectedPart))}`;
  }

  function markSelected(control) {
    control.setAttribute('aria-pressed', String(control.dataset.part === selectedPart));
  }

  function updateSelection() {
    for (const spot of hotspots) {
      markSelected(spot);
      spot.classList.toggle('is-preview', spot.dataset.part === previewPart);
    }
    routeSteps.forEach(markSelected);
    elements['part-picker'].value = selectedPart;
    showDetails(partsById.get(previewPart ?? selectedPart));
  }

  function renderSignal(title, text, peerId, arrow, destination) {
    const row = create('div');
    row.append(create('dt', title, destination ? 'direction-out' : 'direction-in'));
    const description = create('dd', text);
    if (peerId) {
      const peer = partsById.get(peerId);
      const link = button(null, 'connection-link', () => selectPart(peerId, { restoreFocus: true }));
      const icon = create('span', arrow);
      icon.setAttribute('aria-hidden', 'true');
      const direction = destination ? 'Đến' : 'Từ';
      link.append(icon, `${direction} ${peer.name}`);
      link.title = label(peer);
      description.append(create('br'), link);
    }
    row.append(description);
    return row;
  }

  function showDetails(part) {
    elements['part-name'].textContent = part.name;
    elements['part-role'].textContent = part.role;
    elements['part-purpose'].textContent = part.purpose;
    const paths = part.paths.filter((path) => activeRoute === 'all' || path.route === activeRoute);
    const connections = paths.map(({ route, input, output, from, to }) => {
      const section = create('article', null, 'signal-pair');
      const pair = create('dl');
      pair.append(
        renderSignal('Tín hiệu vào', input, from, '←', false),
        renderSignal('Tín hiệu ra', output, to, '→', true)
      );
      section.append(create('h4', routeLabels[route]), pair);
      return section;
    });
    elements['part-paths'].replaceChildren(...connections);
    elements['part-note'].textContent = part.note ?? '';
    elements['part-note'].hidden = !part.note;
    elements['part-panel'].scrollTop = 0;
  }

  function reveal(id) {
    const viewport = elements['drawing-viewport'];
    const [x, y, width, height] = partsById.get(id).box;
    const scale = elements['drawing-stage'].offsetWidth / imageWidth;
    const margin = 24;
    const horizontal = (x + width / 2) * scale;
    const vertical = (y + height / 2) * scale;
    let { scrollLeft: left, scrollTop: top } = viewport;

    if (horizontal < left + margin || horizontal > left + viewport.clientWidth - margin) {
      left = horizontal - viewport.clientWidth / 2;
    }
    if (vertical < top + margin || vertical > top + viewport.clientHeight - margin) {
      top = vertical - viewport.clientHeight / 2;
    }
    viewport.scrollTo(left, top);
  }

  function fitDiagram() {
    const viewport = elements['drawing-viewport'];
    const stage = elements['drawing-stage'];
    const width = Math.round(Math.max(820, viewport.clientWidth) * zoomLevels[zoomIndex]);
    if (!stage.style.width) {
      stage.style.width = `${width}px`;
      return;
    }
    if (width === stage.offsetWidth) return;
    const ratio = width / stage.offsetWidth;
    const middleX = viewport.clientWidth / 2;
    const middleY = viewport.clientHeight / 2;
    const left = (viewport.scrollLeft + middleX) * ratio - middleX;
    const top = (viewport.scrollTop + middleY) * ratio - middleY;
    stage.style.width = `${width}px`;
    viewport.scrollTo(left, top);
  }

  function setZoom(index) {
    zoomIndex = index;
    elements['zoom-in'].disabled = index === zoomLevels.length - 1;
    elements['zoom-out'].disabled = index === 0;
    elements['zoom-reset'].textContent = `${zoomLevels[index] * 100}%`;
    fitDiagram();
  }

  elements['part-picker'].addEventListener('change', () => selectPart(elements['part-picker'].value));
  elements['zoom-in'].addEventListener('click', () => setZoom(zoomIndex + 1));
  elements['zoom-out'].addEventListener('click', () => setZoom(zoomIndex - 1));
  elements['zoom-reset'].addEventListener('click', () => setZoom(0));
  elements['return-to-diagram'].addEventListener('click', () => {
    elements['drawing-heading'].scrollIntoView({ block: 'start' });
    elements['drawing-viewport'].focus({ preventScroll: true });
  });

  updateRoute();
  updateSelection();
  setZoom(0);
  reveal(selectedPart);
  new ResizeObserver(fitDiagram).observe(elements['drawing-viewport']);
})();
