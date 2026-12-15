(() => {
  const { boardLabels, flows, simulate } = signalLabModel;
  const byId = (id) => document.getElementById(id);
  const elements = Object.fromEntries([
    'reset', 'run', 'run-label', 'flow-tag', 'flow-title', 'flow-description', 'stage-count',
    'diagram-grid', 'diagram-mobile-hint', 'nodes', 'flow-input', 'flow-output', 'part-reference', 'part-name', 'part-role',
    'part-description', 'part-input', 'part-output', 'part-control', 'overview-tab', 'notes-tab',
    'note-indicator', 'overview', 'editor', 'description-field', 'notes-field', 'save-status',
    'sim-status', 'variant-label', 'variant', 'level-label', 'level', 'level-value', 'enable-label',
    'enable', 'scope-title', 'scope-key', 'scope-trace', 'sample-in', 'sample-out', 'progress-text',
    'progress', 'step'
  ].map((id) => [id, byId(id)]));
  const flowButtons = Array.from(document.querySelectorAll('[data-flow]'));
  const storagePrefix = 'aeris10.signal-lab.notes.v1/';
  const drafts = new Map();
  const preferences = new Map();
  const sampleFormat = new Intl.NumberFormat('vi', { maximumFractionDigits: 2 });

  let flow;
  let stages = [];
  let results = [];
  let nodes = [];
  let selectedIndex = 0;
  let scopeIndex = 0;
  let progress = 0;
  let timer = null;
  let chartFrame = null;

  function readNote(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      // The editor still works when storage is unavailable or the saved data is malformed.
      return null;
    }
  }

  function fillSelect(select, options) {
    select.replaceChildren(...Object.entries(options).map(([value, label]) => new Option(label, value)));
  }

  function selectFlow(name) {
    flow = flows[name];
    flowButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.flow === name)));
    elements['flow-tag'].textContent = flow.tag;
    elements['flow-title'].textContent = flow.title;
    elements['flow-description'].textContent = flow.description;
    elements['variant-label'].textContent = flow.variantLabel;
    fillSelect(elements.variant, flow.options);
    elements['level-label'].textContent = flow.level.label;
    elements.level.min = flow.level.min;
    elements.level.max = flow.level.max;
    elements.level.value = flow.level.value;
    elements['enable-label'].textContent = flow.enable;
    elements.enable.checked = true;
    setVariant();
  }

  function endpointLabel(endpoint, variant) {
    return typeof endpoint === 'string' ? endpoint : endpoint[variant];
  }

  function setVariant() {
    const variant = elements.variant.value;
    stages = flow.stages(variant);
    elements['flow-input'].textContent = endpointLabel(flow.input, variant);
    elements['flow-output'].textContent = endpointLabel(flow.output, variant);
    elements['stage-count'].textContent = `${stages.length} bước`;
    renderDiagram();
    selectStage(flow.selected);
    resetSimulation();
  }

  function preferredRef(entry) {
    const first = entry.refs[0];
    return preferences.get(`${entry.part.board}/${first}`) || first;
  }

  function renderDiagram() {
    elements['diagram-grid'].style.setProperty('--stages', stages.length);
    elements['diagram-grid'].classList.toggle('is-wide', stages.length > 5);
    elements['diagram-mobile-hint'].hidden = stages.length <= 3;
    nodes = stages.map((entry, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'diagram-node';
      button.dataset.signal = entry.signal;
      const top = document.createElement('span');
      top.className = 'node-top';
      const icon = document.createElement('span');
      icon.className = 'chip-icon';
      icon.setAttribute('aria-hidden', 'true');
      const reference = document.createElement('span');
      reference.className = 'node-ref';
      reference.textContent = preferredRef(entry);
      top.append(icon, reference);
      const name = document.createElement('strong');
      name.className = 'node-name';
      name.textContent = entry.part.name;
      const role = document.createElement('span');
      role.className = 'node-role';
      role.textContent = entry.part.shortRole || entry.part.role;
      button.append(top, name, role);
      button.addEventListener('click', () => selectStage(index));
      return button;
    });
    elements.nodes.replaceChildren(...nodes);
  }

  function selectStage(index) {
    selectedIndex = index;
    scopeIndex = index;
    const entry = stages[index];
    nodes.forEach((button, nodeIndex) => button.setAttribute('aria-pressed', String(nodeIndex === index)));
    elements['part-name'].textContent = entry.part.name;
    elements['part-role'].textContent = `${entry.part.role} · ${boardLabels[entry.part.board]}`;
    fillSelect(elements['part-reference'], Object.fromEntries(entry.refs.map((ref) => [ref, ref])));
    elements['part-reference'].value = preferredRef(entry);
    elements['part-input'].textContent = entry.input;
    elements['part-output'].textContent = entry.output;
    elements['part-control'].textContent = entry.part.control;
    showReference();
  }

  function noteKey() {
    return `${storagePrefix}${stages[selectedIndex].part.board}/${elements['part-reference'].value}`;
  }

  function showReference() {
    const entry = stages[selectedIndex];
    const selectedRef = elements['part-reference'].value;
    nodes[selectedIndex].querySelector('.node-ref').textContent = selectedRef;
    const record = readNote(noteKey());
    const publishedDescription = typeof record?.description === 'string' && record.description || entry.part.description;
    const draft = drafts.get(noteKey());
    elements['part-description'].textContent = publishedDescription;
    elements['description-field'].value = draft?.description ?? publishedDescription;
    elements['notes-field'].value = draft?.notes ?? (typeof record?.notes === 'string' ? record.notes : '');
    elements['note-indicator'].hidden = !record?.description && !record?.notes;
    elements['save-status'].textContent = draft ? 'Có thay đổi chưa lưu' : 'Lưu trên trình duyệt này';
    renderScope();
  }

  function setEditorActive(active) {
    elements['notes-tab'].setAttribute('aria-pressed', String(active));
    elements['overview-tab'].setAttribute('aria-pressed', String(!active));
    elements.overview.hidden = active;
    elements.editor.hidden = !active;
  }

  function saveDraft() {
    drafts.set(noteKey(), {
      description: elements['description-field'].value,
      notes: elements['notes-field'].value
    });
    elements['save-status'].textContent = 'Có thay đổi chưa lưu';
  }

  function storeNotes(event) {
    event.preventDefault();
    const key = noteKey();
    const defaultDescription = stages[selectedIndex].part.description;
    const description = elements['description-field'].value.trim();
    const notes = elements['notes-field'].value.trim();
    const change = { description: description === defaultDescription ? '' : description, notes };
    try {
      if (change.description || change.notes) localStorage.setItem(key, JSON.stringify(change));
      else localStorage.removeItem(key);
    } catch {
      elements['save-status'].textContent = 'Trình duyệt chưa lưu được. Bản nháp vẫn mở.';
      return;
    }

    drafts.delete(key);
    showReference();
    elements['save-status'].textContent = 'Đã lưu trên trình duyệt này';
  }

  function pause() {
    if (timer !== null) clearInterval(timer);
    timer = null;
  }

  function resetSimulation() {
    pause();
    progress = 0;
    scopeIndex = selectedIndex;
    const settings = {
      variant: elements.variant.value,
      level: Number(elements.level.value),
      enabled: elements.enable.checked
    };
    elements['level-value'].value = `${settings.level}${flow.level.unit}`;
    results = simulate(flow, stages, settings);
    updateProgress();
  }

  function advance() {
    if (progress >= stages.length) return;
    scopeIndex = progress;
    progress += 1;
    if (progress === stages.length) pause();
    updateProgress();
  }

  function toggleRun() {
    if (timer !== null) {
      pause();
      updateProgress();
      return;
    }

    if (progress === stages.length) progress = 0;
    timer = setInterval(advance, 680);
    advance();
  }

  function updateProgress() {
    const running = timer !== null;
    const complete = progress === stages.length;
    const blocked = complete && results.some((entry) => entry.output === null);
    const status = running ? 'Đang chạy' : blocked ? 'Đầu ra bị chặn' : complete ? 'Hoàn tất' : progress ? 'Tạm dừng' : 'Sẵn sàng';
    if (elements['sim-status'].textContent !== status) elements['sim-status'].textContent = status;
    elements['sim-status'].dataset.active = String(running || (complete && !blocked));
    elements.run.classList.toggle('is-playing', running);
    elements['run-label'].textContent = running ? 'Tạm dừng' : complete ? 'Chạy lại' : progress ? 'Tiếp tục' : 'Chạy mô phỏng';
    elements.step.disabled = running || complete;
    elements['progress-text'].textContent = `Bước ${progress}/${stages.length}`;
    elements.progress.max = stages.length;
    elements.progress.value = progress;
    nodes.forEach((node, index) => {
      const visited = index < progress;
      const hasOutput = results[index].output !== null;
      node.classList.toggle('is-complete', visited && hasOutput);
      node.classList.toggle('is-blocked', visited && !hasOutput);
      node.classList.toggle('is-current', progress > 0 && index === progress - 1);
    });
    renderScope();
  }

  function sampleLabel(signal) {
    if (!signal) return '—';
    const value = signal.values.at(24);
    if (signal.kind === 'byte') return `${value} · 0x${value.toString(16).toUpperCase().padStart(2, '0')}`;
    if (signal.kind === 'logic') return String(value);
    return `${sampleFormat.format(Math.abs(value) < .005 ? 0 : value)} FS`;
  }

  function renderScope() {
    const entry = stages[scopeIndex];
    const result = results[scopeIndex];
    if (!entry || !result) return;
    const ref = preferredRef(entry);
    chartFrame = result.output;
    elements['scope-title'].textContent = `${entry.part.name} · ${ref}`;
    const status = scopeIndex < progress ? `Bước ${scopeIndex + 1}` : 'Xem trước';
    elements['scope-key'].textContent = `${status} · ${chartFrame ? 'Dạng sóng đầu ra' : 'Tín hiệu bị chặn'}`;
    elements['sample-in'].textContent = `Vào [24]  ${sampleLabel(result.input)}`;
    elements['sample-out'].textContent = `Ra [24]  ${sampleLabel(chartFrame)}`;
    elements['scope-trace'].setAttribute('aria-label', `${entry.part.name}. ${elements['scope-key'].textContent}. ${elements['sample-out'].textContent}`);
    drawScope();
  }

  function drawScope() {
    const canvas = elements['scope-trace'];
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    if (!width || !height) return;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const context = canvas.getContext('2d');
    if (!context) return;
    context.scale(ratio, ratio);
    context.strokeStyle = '#e6dcf5';
    context.lineWidth = 1;
    context.beginPath();
    for (let index = 0; index <= 12; index += 1) {
      const x = index * width / 12;
      context.moveTo(x, 0);
      context.lineTo(x, height);
    }
    for (let index = 0; index <= 4; index += 1) {
      const y = index * height / 4;
      context.moveTo(0, y);
      context.lineTo(width, y);
    }
    context.stroke();
    if (!chartFrame) return;

    const { kind, values } = chartFrame;
    const digital = kind !== 'analog';
    const normalize = kind === 'byte' ? (value) => value / 255 : kind === 'logic' ? (value) => value : (value) => (value + 1) / 2;
    context.strokeStyle = '#7150d1';
    context.lineWidth = 2;
    context.lineJoin = 'round';
    context.beginPath();
    let previousY = 0;
    values.forEach((value, index) => {
      const x = 2 + index / (values.length - 1) * (width - 4);
      const y = 6 + (1 - normalize(value)) * (height - 12);
      if (index === 0) context.moveTo(x, y);
      else {
        if (digital) context.lineTo(x, previousY);
        context.lineTo(x, y);
      }
      previousY = y;
    });
    context.stroke();
  }

  flowButtons.forEach((button) => button.addEventListener('click', () => selectFlow(button.dataset.flow)));
  elements['part-reference'].addEventListener('change', () => {
    const entry = stages[selectedIndex];
    preferences.set(`${entry.part.board}/${entry.refs[0]}`, elements['part-reference'].value);
    showReference();
  });
  elements['overview-tab'].addEventListener('click', () => setEditorActive(false));
  elements['notes-tab'].addEventListener('click', () => setEditorActive(true));
  elements.editor.addEventListener('input', saveDraft);
  elements.editor.addEventListener('submit', storeNotes);
  elements.variant.addEventListener('change', setVariant);
  elements.level.addEventListener('input', resetSimulation);
  elements.enable.addEventListener('change', resetSimulation);
  elements.reset.addEventListener('click', resetSimulation);
  elements.run.addEventListener('click', toggleRun);
  elements.step.addEventListener('click', advance);
  window.addEventListener('storage', (event) => {
    const key = noteKey();
    if (event.key === key && !drafts.has(key)) showReference();
  });
  new ResizeObserver(drawScope).observe(elements['scope-trace']);

  selectFlow('rx');
})();
