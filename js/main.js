// 座標轉換器 — main.js — DOM wiring

'use strict';

(function () {
  const $ = id => document.getElementById(id);

  const srcSel = $('src-sys');
  const dstSel = $('dst-sys');
  const inputEl = $('input');
  const outputEl = $('output');
  const srcHint = $('src-hint');
  const dstHint = $('dst-hint');

  let axisOrder = 'lonlat'; // 'lonlat' (default) | 'latlon'

  // ── Populate system dropdowns ──────────────────────────────────────
  SYSTEMS.forEach(s => {
    srcSel.add(new Option(s.label, s.key));
    dstSel.add(new Option(s.label, s.key));
  });
  srcSel.value = 'WGS84';
  dstSel.value = 'TWD97_121';

  // ── Hints reflecting current systems + axis order ──────────────────
  function refreshHints() {
    srcHint.textContent = axisHint(getSystem(srcSel.value), axisOrder);
    dstHint.textContent = axisHint(getSystem(dstSel.value), axisOrder);
  }

  // The lat/lon order toggle only matters when WGS84 (geographic) is involved.
  function refreshAxisVisibility() {
    const involvesGeo = getSystem(srcSel.value).kind === 'geographic'
                     || getSystem(dstSel.value).kind === 'geographic';
    $('axis-row').hidden = !involvesGeo;
  }

  // Input placeholder follows the chosen source coordinate system.
  function refreshPlaceholder() {
    inputEl.placeholder = examplePlaceholder(getSystem(srcSel.value), axisOrder);
  }

  function refreshUI() {
    refreshHints();
    refreshAxisVisibility();
    refreshPlaceholder();
  }

  // ── Run conversion and render ──────────────────────────────────────
  function run() {
    outputEl.value = convertText(inputEl.value, srcSel.value, dstSel.value, axisOrder).join('\n');
  }

  // ── Events ─────────────────────────────────────────────────────────
  $('btn-convert').addEventListener('click', run);

  srcSel.addEventListener('change', () => { refreshUI(); if (inputEl.value.trim()) run(); });
  dstSel.addEventListener('change', () => { refreshUI(); if (inputEl.value.trim()) run(); });

  $('btn-swap').addEventListener('click', () => {
    const a = srcSel.value;
    srcSel.value = dstSel.value;
    dstSel.value = a;
    // Move existing output into input so a swap feels like "convert back".
    if (outputEl.value.trim()) inputEl.value = outputEl.value;
    refreshUI();
    if (inputEl.value.trim()) run();
  });

  $('btn-axis-lonlat').addEventListener('click', () => setAxis('lonlat'));
  $('btn-axis-latlon').addEventListener('click', () => setAxis('latlon'));

  function setAxis(order) {
    axisOrder = order;
    $('btn-axis-lonlat').classList.toggle('active', order === 'lonlat');
    $('btn-axis-latlon').classList.toggle('active', order === 'latlon');
    refreshHints();
    refreshPlaceholder();
    if (inputEl.value.trim()) run();
  }

  $('btn-clear').addEventListener('click', () => {
    inputEl.value = '';
    outputEl.value = '';
    inputEl.focus();
  });

  $('btn-copy').addEventListener('click', async () => {
    if (!outputEl.value) return;
    try {
      await navigator.clipboard.writeText(outputEl.value);
    } catch {
      outputEl.select();
      document.execCommand('copy');
    }
    const note = $('copy-note');
    note.hidden = false;
    setTimeout(() => { note.hidden = true; }, 1500);
  });

  $('help-toggle').addEventListener('click', () => {
    const body = $('help-body');
    const open = body.hidden;
    body.hidden = !open;
    $('help-toggle').textContent = open ? '❓ 使用說明 ▼' : '❓ 使用說明 ▶';
  });

  // Ctrl/Cmd+Enter to convert from the input box.
  inputEl.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); }
  });

  refreshUI();
})();
