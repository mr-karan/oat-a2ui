import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const win = new Window({ url: 'https://oat.ink/' });
Object.assign(globalThis, {
  window: win,
  document: win.document,
  HTMLElement: win.HTMLElement,
  HTMLInputElement: win.HTMLInputElement,
  Node: win.Node,
  Element: win.Element,
  Event: win.Event,
  CustomEvent: win.CustomEvent,
  customElements: win.customElements,
});

const {
  A2UI_VERSION,
  A2UIHost,
  OAT_CATALOG_ID,
  basicCatalog,
  mountSurface,
  oatCatalog,
} = await import('../dist/index.js');

describe('Oat Extended Catalog (oat.ink:extended)', () => {
  beforeEach(() => {
    win.document.body.textContent = '';
    delete win.ot;
  });

  it('renders all 10 oat.ink:extended components with reactivity, two-way Switch, Table rows, and Dropdown actions', async () => {
    const outbound = [];
    const host = new A2UIHost({
      catalogs: [basicCatalog, oatCatalog],
      onRendererMessage: (m) => outbound.push(m),
    });
    const container = win.document.createElement('div');
    win.document.body.appendChild(container);

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'oat-surf',
        catalogId: OAT_CATALOG_ID,
        dataModel: {
          alertMsg: 'System healthy',
          isOpen: true,
          badgeText: 'v1.0',
          darkMode: false,
          progressVal: 45,
          meterVal: 80,
          rows: [
            { name: 'Alpha', status: 'Active' },
            { name: 'Beta', status: 'Paused' },
          ],
          cards: [
            { id: 'g1', title: 'Cell 1' },
            { id: 'g2', title: 'Cell 2' },
          ],
        },
        components: [
          {
            id: 'root',
            component: 'Column',
            children: [
              'alert', 'accordion', 'badge', 'switch', 'progress',
              'progress-indet', 'meter', 'table', 'grid-static', 'grid-tmpl',
              'dropdown', 'skel-1', 'skel-3',
            ],
          },
          { id: 'alert', component: 'Alert', title: 'Status', message: { '@path': '/alertMsg' }, variant: 'success' },
          {
            id: 'accordion',
            component: 'Accordion',
            items: [
              { title: 'Section 1', child: 'acc-body-1', open: { '@path': '/isOpen' } },
              { title: 'Section 2', child: 'acc-body-2', open: false },
            ],
          },
          { id: 'acc-body-1', component: 'Text', text: 'Body 1' },
          { id: 'acc-body-2', component: 'Text', text: 'Body 2' },
          { id: 'badge', component: 'Badge', text: { '@path': '/badgeText' }, variant: 'primary', outline: true },
          {
            id: 'switch',
            component: 'Switch',
            label: 'Dark Mode',
            value: { '@path': '/darkMode' },
            checks: [
              { condition: { '@path': '/darkMode' }, message: 'Must enable dark mode' },
            ],
          },
          { id: 'progress', component: 'Progress', label: 'Upload', value: { '@path': '/progressVal' }, max: 100 },
          { id: 'progress-indet', component: 'Progress', max: 100 },
          { id: 'meter', component: 'Meter', label: 'CPU', value: { '@path': '/meterVal' }, min: 0, max: 100, low: 30, high: 75, optimum: 50 },
          {
            id: 'table',
            component: 'Table',
            caption: 'Services',
            columns: [{ key: 'name', label: 'Name' }, { key: 'status', label: 'Status' }],
            rows: { '@path': '/rows' },
          },
          { id: 'grid-static', component: 'Grid', columns: 12, spans: [4, 8], children: ['g-a', 'g-b'] },
          { id: 'g-a', component: 'Text', text: 'Left' },
          { id: 'g-b', component: 'Text', text: 'Right' },
          { id: 'grid-tmpl', component: 'Grid', columns: 2, children: { componentId: 'g-cell', path: '/cards' } },
          { id: 'g-cell', component: 'Text', text: { '@path': 'title' } },
          {
            id: 'dropdown',
            component: 'Dropdown',
            label: 'Actions',
            items: [
              { label: 'Refresh', action: { event: { name: 'refresh_data', context: { src: 'menu' } } } },
              { label: 'Export', action: { event: { name: 'export_csv' } } },
            ],
          },
          { id: 'skel-1', component: 'Skeleton', width: '10rem', height: '2rem' },
          { id: 'skel-3', component: 'Skeleton', lines: 3 },
        ],
      },
    });

    const surface = host.getSurface('oat-surf');
    const handle = mountSurface(surface, host, container);

    // 1. Alert
    const alertEl = container.querySelector('[data-a2ui-id="alert"][data-a2ui-component="Alert"]');
    assert.equal(alertEl.getAttribute('role'), 'alert');
    assert.equal(alertEl.dataset.variant, 'success');
    assert.ok(alertEl.textContent.includes('Status'));
    assert.ok(alertEl.textContent.includes('System healthy'));

    // 2. Accordion
    const detailsEls = [...container.querySelectorAll('[data-a2ui-id="accordion"] details')];
    assert.equal(detailsEls.length, 2);
    assert.equal(detailsEls[0].open, true);
    assert.equal(detailsEls[1].open, false);
    assert.equal(detailsEls[0].querySelector('summary')?.textContent, 'Section 1');

    // 3. Badge
    const badgeEl = container.querySelector('[data-a2ui-id="badge"][data-a2ui-component="Badge"]');
    assert.equal(badgeEl.classList.contains('badge'), true);
    assert.equal(badgeEl.classList.contains('outline'), true);
    assert.equal(badgeEl.dataset.variant, 'primary');
    assert.equal(badgeEl.textContent, 'v1.0');

    // 4. Switch (two-way binding + CheckRule)
    const switchInput = container.querySelector('[data-a2ui-id="switch"] input[role="switch"]');
    assert.equal(switchInput.checked, false);
    assert.equal(switchInput.getAttribute('aria-invalid'), 'true');
    switchInput.checked = true;
    switchInput.dispatchEvent(new win.Event('change', { bubbles: true }));
    assert.equal(surface.dataModel.get('/darkMode'), true);
    assert.equal(switchInput.getAttribute('aria-invalid'), null);

    // 5. Progress
    const progressEl = container.querySelector('[data-a2ui-id="progress"] progress');
    assert.equal(progressEl.value, 45);
    assert.equal(progressEl.max, 100);
    const indetProgress = container.querySelector('[data-a2ui-id="progress-indet"][data-a2ui-component="Progress"]');
    assert.equal(indetProgress.getAttribute('value'), null);

    // 6. Meter (check attributes since happy-dom HTMLMeterElement getters clamp to 1)
    const meterEl = container.querySelector('[data-a2ui-id="meter"] meter');
    assert.equal(meterEl.getAttribute('value'), '80');
    assert.equal(meterEl.getAttribute('min'), '0');
    assert.equal(meterEl.getAttribute('max'), '100');
    assert.equal(meterEl.getAttribute('low'), '30');
    assert.equal(meterEl.getAttribute('high'), '75');
    assert.equal(meterEl.getAttribute('optimum'), '50');

    // 7. Table reactive rows
    const tableWrap = container.querySelector('[data-a2ui-id="table"][data-a2ui-component="Table"]');
    assert.equal(tableWrap.querySelector('caption')?.textContent, 'Services');
    assert.equal(tableWrap.querySelectorAll('tbody tr').length, 2);
    assert.equal(tableWrap.querySelector('tbody tr td')?.textContent, 'Alpha');

    host.processMessage({
      version: A2UI_VERSION,
      updateDataModel: {
        surfaceId: 'oat-surf',
        path: '/rows',
        value: [
          { name: 'Alpha', status: 'Active' },
          { name: 'Beta', status: 'Active' },
          { name: 'Gamma', status: 'New' },
        ],
      },
    });
    assert.equal(tableWrap.querySelectorAll('tbody tr').length, 3);
    assert.equal(tableWrap.querySelectorAll('tbody tr')[2].querySelector('td')?.textContent, 'Gamma');

    // 8. Grid static & template
    const staticGridCols = [...container.querySelectorAll('[data-a2ui-id="grid-static"][data-a2ui-component="Grid"] > div')];
    assert.equal(staticGridCols[0].className, 'col-4');
    assert.equal(staticGridCols[1].className, 'col-8');
    const tmplGridCols = [...container.querySelectorAll('[data-a2ui-id="grid-tmpl"][data-a2ui-component="Grid"] > div')];
    assert.equal(tmplGridCols.length, 2);
    assert.equal(tmplGridCols[0].className, 'col-6');

    // 9. Dropdown menu action
    const dropdownEl = container.querySelector('[data-a2ui-id="dropdown"][data-a2ui-component="Dropdown"]');
    const triggerBtn = dropdownEl.querySelector('button[popovertarget]');
    const menuItems = [...dropdownEl.querySelectorAll('menu[popover] button[role="menuitem"]')];
    assert.equal(triggerBtn.textContent, 'Actions');
    assert.equal(menuItems.length, 2);
    menuItems[0].click();
    await new Promise((r) => setTimeout(r, 5));
    const actionMsg = outbound.find((m) => 'action' in m);
    assert.ok(actionMsg);
    assert.equal(actionMsg.action.name, 'refresh_data');
    assert.deepEqual(actionMsg.action.context, { src: 'menu' });

    // 10. Skeleton
    const skel1 = container.querySelector('[data-a2ui-id="skel-1"][data-a2ui-component="Skeleton"]');
    assert.equal(skel1.className, 'skeleton');
    assert.equal(skel1.style.width, '10rem');
    assert.equal(skel1.style.height, '2rem');
    const skel3Bars = container.querySelectorAll('[data-a2ui-id="skel-3"] .skeleton.line');
    assert.equal(skel3Bars.length, 3);

    handle.dispose();
  });

  it('invokes oat:toast via callRendererFunction (window.ot.toast or oat-a2ui-toast fallback)', async () => {
    const outbound = [];
    const host = new A2UIHost({
      catalogs: [basicCatalog, oatCatalog],
      onRendererMessage: (m) => outbound.push(m),
    });

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: { surfaceId: 'toast-surf', catalogId: OAT_CATALOG_ID },
    });

    // Fallback CustomEvent when window.ot.toast is absent
    const dispatched = [];
    const listener = (e) => dispatched.push(e.detail);
    win.addEventListener('oat-a2ui-toast', listener);

    host.processMessage({
      version: A2UI_VERSION,
      callRendererFunction: {
        surfaceId: 'toast-surf',
        functionCallId: 't-1',
        callFunction: {
          '@call': 'oat:toast',
          args: {
            message: 'Saved!',
            title: 'Done',
            variant: 'success',
            duration: 3000,
            placement: 'top-right',
          },
        },
      },
    });

    await new Promise((r) => setTimeout(r, 10));
    win.removeEventListener('oat-a2ui-toast', listener);

    assert.equal(dispatched.length, 1);
    assert.deepEqual(dispatched[0], {
      message: 'Saved!',
      title: 'Done',
      variant: 'success',
      duration: 3000,
      placement: 'top-right',
    });

    // Native window.ot.toast when present
    const otCalls = [];
    win.ot = {
      toast(message, title, options) {
        otCalls.push({ message, title, options });
        return 'toast-id-42';
      },
    };

    host.processMessage({
      version: A2UI_VERSION,
      callRendererFunction: {
        surfaceId: 'toast-surf',
        functionCallId: 't-2',
        callFunction: {
          '@call': 'oat:toast',
          args: { message: 'Hello Oat', variant: 'info' },
        },
      },
    });

    await new Promise((r) => setTimeout(r, 10));
    assert.equal(otCalls.length, 1);
    assert.deepEqual(otCalls[0], {
      message: 'Hello Oat',
      title: undefined,
      options: { variant: 'info' },
    });

    const resp2 = outbound.find(
      (m) => 'rendererFunctionResponse' in m && m.rendererFunctionResponse.functionCallId === 't-2',
    );
    assert.equal(resp2.rendererFunctionResponse.value, 'toast-id-42');
  });
});
