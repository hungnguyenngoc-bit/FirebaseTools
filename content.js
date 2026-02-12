(() => {
  // Match any element carrying these classes (table or container)
  const TARGET_SELECTOR = '.summary-detail.variant-summary-content.ng-star-inserted';
  const BTN_CLASS = 'summary-overlay-btn';
  const BACKDROP_CLASS = 'summary-modal-backdrop';
  const MODAL_CLASS = 'summary-modal';
  const VARIANT_SELECTOR = '.variant-container[aria-label], .variant-container';
  const STORAGE_KEY = 'abtoolEnabled';
  const UPDATE_CFG_VIS_KEY = 'showUpdateConditionConfigButton';
  const FEATURE_BAR_SELECTOR = '.feature-bar-content';
  const UPDATE_BTN_CLASS = 'update-config-btn';
  const TOKEN_KEY = 'googleAccessToken';
  const DRIVE_FILE_ID = '1zGrzcDaUzJ5v_iTtMk1wEBc-StdujSgc';
  const REMOTE_CONFIG_URL =
    'https://firebaseremoteconfig.googleapis.com/v1/projects/beat-hopper/remoteConfig';
  let observer;
  let started = false;

  const getText = (node) => (node ? node.textContent.trim().replace(/\s+/g, ' ') : '');

  function injectStyles() {
    if (document.getElementById('summary-overlay-styles')) return;
    const style = document.createElement('style');
    style.id = 'summary-overlay-styles';
    style.textContent = `
      .${BTN_CLASS} {
        position: absolute;
        top: 6px;
        left: 6px;
        z-index: 9999;
        padding: 4px 8px;
        font-size: 12px;
        background: #006cff;
        color: #fff;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        opacity: 0.9;
        box-shadow: 0 2px 6px rgba(0,0,0,0.2);
      }
      .${BTN_CLASS}:hover { opacity: 1; }
      .${BACKDROP_CLASS} {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.55);
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .${MODAL_CLASS} {
        background: #fff;
        padding: 16px;
        border-radius: 8px;
        max-height: 80vh;
        max-width: 90vw;
        overflow: auto;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
        font-size: 13px;
        line-height: 1.35;
        color: #000;
      }
      .${MODAL_CLASS} h3 {
        margin: 0 0 8px 0;
        font-size: 15px;
      }
      .${MODAL_CLASS} table {
        border-collapse: collapse;
        width: 100%;
        table-layout: fixed;
      }
      .${MODAL_CLASS} th {
        border: 1px solid #ccc;
        padding: 6px;
        text-align: left;
        vertical-align: top;
        word-break: break-word;
        background: #d0d0d0;
        color: #000;
        width: 300px;
        overflow: auto;
      }
      .${MODAL_CLASS} td {
        border: 1px solid #ccc;
        padding: 6px;
        text-align: left;
        vertical-align: top;
        word-break: break-word;
        background: #f0f0f0;
        color: #000;
        width: 300px;
        overflow: auto;
      }
      .summary-table-wrapper {
        max-height: 70vh;
        max-width: 100%;
        overflow: auto;
      }
      .summary-generator {
        position: absolute;
        bottom: 12px;
        left: 12px;
        display: flex;
        gap: 8px;
        align-items: center;
        z-index: 2;
      }
      .summary-generator button {
        background: #0b6cff;
        color: #fff;
        border: none;
        border-radius: 4px;
        padding: 6px 10px;
        font-size: 12px;
        cursor: pointer;
        min-width: 180px;
      }
      .summary-generator select {
        font-size: 12px;
        padding: 6px 8px;
        border-radius: 4px;
        border: 1px solid #ccc;
        min-width: 180px;
      }
      .summary-modal-close {
        float: right;
        cursor: pointer;
        font-weight: bold;
        padding: 0 4px;
      }
      .variant-actions {
        position: absolute;
        top: 10px;
        left: -25px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        z-index: 3;
      }
      .variant-actions button {
        width: 25px;
        height: 25px;
        padding: 0;
        border: none;
        border-radius: 4px;
        color: #fff;
        cursor: pointer;
        box-shadow: 0 2px 6px rgba(0,0,0,0.2);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .variant-copy-btn { background: #ff9800; }
      .variant-paste-btn { background: #0b6cff; }
      .variant-clear-btn { background: #e53935; }
      .variant-actions button svg {
        width: 14px;
        height: 14px;
        fill: #fff;
      }
      .summary-toast {
        position: fixed;
        bottom: 16px;
        left: 50%;
        transform: translateX(-50%);
        background: #2e7d32;
        color: #fff;
        padding: 10px 14px;
        border-radius: 6px;
        font-size: 13px;
        z-index: 12000;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        max-width: 320px;
        pointer-events: none;
      }
      .summary-toast.error {
        background: #e53935;
      }
      .${UPDATE_BTN_CLASS} {
        position: absolute;
        top: 6px;
        right: 6px;
        z-index: 5;
        padding: 4px 8px;
        font-size: 12px;
        background: #5e35b1;
        color: #fff;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        opacity: 0.9;
        box-shadow: 0 2px 6px rgba(0,0,0,0.2);
      }
      .${UPDATE_BTN_CLASS}.off {
        background: #9e9e9e;
      }
      .${UPDATE_BTN_CLASS}:hover { opacity: 1; }
    `;
    document.head.appendChild(style);
  }

  function extractTableData(container) {
    // Only read inside the values block, ignore description or other siblings
    const valuesBlock = container.querySelector('.content.values.ng-star-inserted');
    if (!valuesBlock) return { headers: [], rows: [] };

    const headers = [...valuesBlock.querySelectorAll('.variant-header .param-key')].map(getText);
    const rows = [...valuesBlock.querySelectorAll('.values .row')].map((row) =>
      [...row.querySelectorAll('.param-value')].map(getText)
    );

    return { headers, rows };
  }

  function buildModalContent(container) {
    const { headers, rows } = extractTableData(container);
    const backdrop = document.createElement('div');
    backdrop.className = BACKDROP_CLASS;

    const modal = document.createElement('div');
    modal.className = MODAL_CLASS;

    const title = 'Summary Detail';

    modal.innerHTML = `
      <div class="summary-modal-close" title="Close">x</div>
      <h3>${title}</h3>
      <div class="summary-table-wrapper">
        <table>
          <thead>
            <tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${rows.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;

    // Generator bar (bottom-left)
    const generator = document.createElement('div');
    generator.className = 'summary-generator';

    const select = document.createElement('select');
    rows.forEach((row, idx) => {
      const label = row[0] || `Row ${idx + 1}`;
      const option = document.createElement('option');
      option.value = String(idx);
      option.textContent = label;
      select.appendChild(option);
    });

    const genBtn = document.createElement('button');
    genBtn.textContent = 'Gen Deeplink AB test config';

    function buildPayload(row) {
      const list = headers.reduce((acc, h, i) => {
        const value = row[i] || '';
        if (value === '(no change)') return acc;
        acc.push({ name: h || `col${i + 1}`, value });
        return acc;
      }, []);
      return JSON.stringify({ list }, null, 2);
    }

    async function saveJson(jsonText, filename) {
      const blob = new Blob([jsonText], { type: 'application/json' });
      if (window.showSaveFilePicker) {
        try {
          const handle = await window.showSaveFilePicker({
            suggestedName: filename,
            types: [
              {
                description: 'JSON',
                accept: { 'application/json': ['.json'] }
              }
            ]
          });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          return;
        } catch (err) {
          // fallback below
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    async function handleSelect(idxStr) {
      const idx = Number(idxStr);
      const row = rows[idx];
      if (!row) return;
      const json = buildPayload(row);
      const safeName = (row[0] || `row_${idx + 1}`).replace(/[^\w.-]+/g, '_');
      await saveJson(json, `${safeName || 'abtest'}.json`);
    }

    genBtn.addEventListener('click', () => {
      handleSelect(select.value);
    });

    generator.appendChild(select);
    generator.appendChild(genBtn);
    modal.appendChild(generator);

    const close = () => {
      document.removeEventListener('keydown', onEsc);
      backdrop.remove();
    };
    const onEsc = (e) => { if (e.key === 'Escape') close(); };

    modal.querySelector('.summary-modal-close')?.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    document.addEventListener('keydown', onEsc);

    backdrop.appendChild(modal);
    return backdrop;
  }

  function showModal(container) {
    const modal = buildModalContent(container);
    document.body.appendChild(modal);
  }

  function addButton(el) {
    if (el.dataset.summaryOverlayBound) return;
    el.dataset.summaryOverlayBound = 'true';

    const position = getComputedStyle(el).position;
    if (position === 'static') {
      el.style.position = 'relative';
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BTN_CLASS;
    btn.textContent = 'View';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showModal(el);
    });

    el.insertAdjacentElement('afterbegin', btn);
  }

  async function downloadConditionConfig() {
    chrome.storage?.sync.get([TOKEN_KEY], async (res) => {
        const token = res[TOKEN_KEY];
        if (!token) {
          showToast('Not signed in. Please sign in first.', true);
          return;
        }
        try {
          const metaUrl =
            `https://www.googleapis.com/drive/v3/files/${DRIVE_FILE_ID}` +
            `?fields=id,name,mimeType,shortcutDetails,driveId&supportsAllDrives=true`;
          const metaRes = await fetch(metaUrl, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (!metaRes.ok) {
            const metaText = await metaRes.text();
            showToast(`Drive access check failed: ${metaRes.status}`, true);
            console.error('Drive meta error:', metaRes.status, metaText);
            return;
          }
          const meta = await metaRes.json();
          const targetId =
            meta?.mimeType === 'application/vnd.google-apps.shortcut'
              ? meta?.shortcutDetails?.targetId
              : meta?.id;
          if (!targetId) {
            showToast('Drive file not found.', true);
            return;
          }

          const response = await fetch(REMOTE_CONFIG_URL, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (!response.ok) {
            const errText = await response.text();
            showToast(`Download failed: ${response.status}`, true);
            console.error('Remote Config error:', response.status, errText);
            return;
          }
          const text = await response.text();

          const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${targetId}?uploadType=media&supportsAllDrives=true`;
          const updateRes = await fetch(updateUrl, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: text
          });

          if (!updateRes.ok) {
            const errText = await updateRes.text();
            if (updateRes.status === 404) {
              showToast('Drive file not found.', true);
            } else if (updateRes.status === 403) {
              showToast('Drive update forbidden. Check scopes/permissions.', true);
            } else {
              showToast(`Drive update failed: ${updateRes.status}`, true);
            }
            console.error('Drive update error:', updateRes.status, errText);
            return;
          }

          const now = new Date();
          const yy = String(now.getFullYear()).slice(-2);
          const MM = String(now.getMonth() + 1).padStart(2, '0');
          const dd = String(now.getDate()).padStart(2, '0');
          const hh = String(now.getHours()).padStart(2, '0');
          const mm = String(now.getMinutes()).padStart(2, '0');
          const newName = `TH-RemoteConditions_${yy}${MM}${dd}_${hh}${mm}.json`;

          const renameUrl = `https://www.googleapis.com/drive/v3/files/${targetId}?supportsAllDrives=true`;
          const renameRes = await fetch(renameUrl, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name: newName })
          });
          if (!renameRes.ok) {
            const errText = await renameRes.text();
            showToast('Config uploaded, rename failed.', true);
            console.error('Drive rename error:', renameRes.status, errText);
            return;
          }

          const confirmUrl =
            `https://www.googleapis.com/drive/v3/files/${targetId}` +
            `?fields=id,name&supportsAllDrives=true`;
          const confirmRes = await fetch(confirmUrl, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (confirmRes.ok) {
            const meta = await confirmRes.json();
            showToast(`Config renamed: ${meta?.name || newName}`);
            console.log('Drive rename success:', meta);
          } else {
            showToast('Config uploaded and rename requested');
            console.log('Drive rename status:', renameRes.status);
          }
        } catch (err) {
          showToast('Update failed', true);
        }
    });
  }

  function addUpdateConfigButton() {
    const bar = document.querySelector(FEATURE_BAR_SELECTOR);
    if (!bar || bar.dataset.updateConfigBound) return;
    bar.dataset.updateConfigBound = 'true';

    const pos = getComputedStyle(bar).position;
    if (pos === 'static') bar.style.position = 'relative';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = UPDATE_BTN_CLASS;
    btn.textContent = 'Update Condition Config';

    btn.addEventListener('click', () => {
      downloadConditionConfig();
    });

    bar.appendChild(btn);
  }

  // Variant copy/paste
  function collectVariantRows(container) {
    const rows = [...container.querySelectorAll('.variant-param[title]')].map((row) => {
      const key = row.getAttribute('title')?.trim();
      const input = row.querySelector('.param-input');
      return key && input ? { key, input } : null;
    }).filter(Boolean);
    return rows;
  }

  function showToast(message, isError = false) {
    const existing = document.querySelector('.summary-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'summary-toast' + (isError ? ' error' : '');
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2000);
  }

    async function copyVariant(container) {
    const rows = collectVariantRows(container);
    const list = rows.map(({ key, input }) => ({
      name: key,
      value: input.value || input.placeholder || ''
    }));
    const text = JSON.stringify({ list }, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied");
    } catch (err) {
      showToast("Cannot write to clipboard. Check permissions.", true);
    }
  }

  async function pasteVariant(container) {
    let text;
    try {
      text = await navigator.clipboard.readText();
    } catch (err) {
      showToast("Cannot read clipboard. Check permissions.", true);
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      showToast("Clipboard is not valid JSON.", true);
      return;
    }
    const rows = collectVariantRows(container);
    const currentKeys = new Set(rows.map((r) => r.key));
    const incoming = (parsed?.list || []).map((item) => ({ name: item?.name, value: item?.value }));
    const incomingKeys = new Set(incoming.map((i) => i.name));

    const missing = [...currentKeys].filter((k) => !incomingKeys.has(k));
    const extra = [...incomingKeys].filter((k) => !currentKeys.has(k));

    if (missing.length || extra.length) {
      const parts = [];
      if (missing.length) parts.push(`Missing keys: ${missing.join(', ')}`);
      if (extra.length) parts.push(`Unexpected keys: ${extra.join(', ')}`);
      showToast(parts.join("`n"), true);
    }

    incoming.forEach((item) => {
      const row = rows.find((r) => r.key === item.name);
      if (!row) return;
      row.input.value = item.value ?? '';
      row.input.dispatchEvent(new Event('input', { bubbles: true }));
      row.input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    showToast("Pasted");
  }

  function clearVariant(container) {
    const rows = collectVariantRows(container);
    rows.forEach(({ input }) => {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    showToast("Cleared");
  }
  function addVariantActions(container) {
    if (container.dataset.variantActionsBound) return;
    container.dataset.variantActionsBound = 'true';
    const rows = collectVariantRows(container);
    if (!rows.length) return;

    const pos = getComputedStyle(container).position;
    if (pos === 'static') container.style.position = 'relative';

    const bar = document.createElement('div');
    bar.className = 'variant-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'variant-copy-btn';
    copyBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>';
    copyBtn.setAttribute('title', 'Copy');
    copyBtn.addEventListener('click', () => copyVariant(container));

    const pasteBtn = document.createElement('button');
    pasteBtn.type = 'button';
    pasteBtn.className = 'variant-paste-btn';
    pasteBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M19 2h-4.18C14.4.84 13.3 0 12 0s-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v3h2V4h3v2h6V4h3v16H5v-3H3v3c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM12 2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm-1 9-3 3 1.41 1.41L11 14.83V20h2v-5.17l1.59 1.58L16 14l-3-3-2 2z"/></svg>';
    pasteBtn.setAttribute('title', 'Paste');
    pasteBtn.addEventListener('click', () => pasteVariant(container));

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'variant-clear-btn';
    clearBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M16 9v10H8V9h8m-1.5-6H9.5l-1 1H5v2h14V4h-3.5l-1-1z"/></svg>';
    clearBtn.setAttribute('title', 'Clear');
    clearBtn.addEventListener('click', () => clearVariant(container));

    bar.appendChild(copyBtn);
    bar.appendChild(pasteBtn);
    bar.appendChild(clearBtn);
    container.insertAdjacentElement('afterbegin', bar);
  }

  function scan() {
    document.querySelectorAll(TARGET_SELECTOR).forEach(addButton);
    document.querySelectorAll(VARIANT_SELECTOR).forEach(addVariantActions);
    chrome.storage?.sync.get([UPDATE_CFG_VIS_KEY], (res) => {
      const showBtn = res[UPDATE_CFG_VIS_KEY] === true;
      if (showBtn) addUpdateConfigButton();
    });
  }

  function cleanupUI() {
    document.querySelectorAll(`.${BTN_CLASS}, .${BACKDROP_CLASS}, .variant-actions, .summary-toast`).forEach((el) => el.remove());
    const style = document.getElementById('summary-overlay-styles');
    if (style) style.remove();
  }

  function start() {
    if (started) return;
    started = true;
    injectStyles();
    scan();
    observer = new MutationObserver(() => scan());
    observer.observe(document.documentElement || document.body, { childList: true, subtree: true });
  }

  function stop() {
    if (!started) return;
    started = false;
    cleanupUI();
    if (observer) {
      observer.disconnect();
      observer = undefined;
    }
  }

  // Default ON while waiting for storage; if storage says off, we stop.
  start();

  chrome.storage?.sync.get([STORAGE_KEY], (res) => {
    const enabled = res[STORAGE_KEY] !== false; // default true
    if (!enabled) stop();
  });

  chrome.storage?.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !changes[STORAGE_KEY]) return;
    const newVal = changes[STORAGE_KEY].newValue;
    if (newVal === false) {
      stop();
    } else {
      start();
    }
  });

  chrome.storage?.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !changes[UPDATE_CFG_VIS_KEY]) return;
    const showBtn = changes[UPDATE_CFG_VIS_KEY].newValue === true;
    const bar = document.querySelector(FEATURE_BAR_SELECTOR);
    const existing = bar?.querySelector(`.${UPDATE_BTN_CLASS}`);
    if (!showBtn && existing) {
      existing.remove();
      if (bar) delete bar.dataset.updateConfigBound;
    }
    if (showBtn) addUpdateConfigButton();
  });
})();

