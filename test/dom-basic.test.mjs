import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

// Install happy-dom globals BEFORE importing dist/index.js so custom elements
// and instanceof checks bind to happy-dom's HTMLElement / HTMLInputElement.
const win = new Window({ url: 'https://oat.ink/' });
Object.assign(globalThis, {
  window: win,
  document: win.document,
  HTMLElement: win.HTMLElement,
  HTMLInputElement: win.HTMLInputElement,
  HTMLTextAreaElement: win.HTMLTextAreaElement,
  Node: win.Node,
  Element: win.Element,
  Event: win.Event,
  CustomEvent: win.CustomEvent,
  KeyboardEvent: win.KeyboardEvent,
  MouseEvent: win.MouseEvent,
  customElements: win.customElements,
});

const {
  A2UI_VERSION,
  A2UIHost,
  BASIC_CATALOG_ID,
  basicCatalog,
  defineOatA2UI,
  mountSurface,
  oatCatalog,
} = await import('../dist/index.js');

defineOatA2UI();

describe('DOM Basic Catalog & Web Components (happy-dom)', () => {
  beforeEach(() => {
    win.document.body.textContent = '';
  });

  it('mounts <ot-a2ui-surface> and <ot-a2ui-inspector> and updates inspector tabs', () => {
    const surfaceEl = win.document.createElement('ot-a2ui-surface');
    surfaceEl.id = 'main-surface';
    const inspectorEl = win.document.createElement('ot-a2ui-inspector');
    inspectorEl.setAttribute('for', 'main-surface');

    win.document.body.appendChild(surfaceEl);
    win.document.body.appendChild(inspectorEl);

    const events = [];
    surfaceEl.addEventListener('a2ui-surface-create', (e) => events.push(e.detail.surfaceId));

    surfaceEl.feed({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'surf-1',
        dataModel: { greeting: 'Hello Oat' },
        components: [
          { id: 'root', component: 'Text', text: { '@path': '/greeting' }, variant: 'h2' },
        ],
      },
    });

    assert.deepEqual(events, ['surf-1']);
    assert.equal(surfaceEl.querySelector('h2')?.textContent, 'Hello Oat');

    // Wire tab shows inbound message
    assert.ok(inspectorEl.textContent.includes('surf-1'));

    // Switch to Data Model tab
    const tabs = [...inspectorEl.querySelectorAll('[role="tab"]')];
    tabs[1].click();
    assert.ok(inspectorEl.textContent.includes('Hello Oat'));

    // Switch to Graph tab
    tabs[2].click();
    assert.ok(inspectorEl.textContent.includes('"component": "Text"'));
  });

  it('renders all 18 Basic Catalog components with zero XSS in Markdown and sanitized URLs', () => {
    const host = new A2UIHost({ catalogs: [basicCatalog] });
    const container = win.document.createElement('div');
    win.document.body.appendChild(container);

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'all-18',
        dataModel: {
          textInput: 'Ada',
          checked: true,
          choice: ['a'],
          slider: 40,
          date: '2026-11-26',
          listItems: [{ id: '1', label: 'Row One' }, { id: '2', label: 'Row Two' }],
        },
        components: [
          {
            id: 'root',
            component: 'Column',
            justify: 'start',
            align: 'stretch',
            children: [
              't-body', 't-h1', 't-cap', 'img-ok', 'img-xss', 'ico', 'vid', 'aud',
              'row', 'list-tmpl', 'card', 'tabs', 'modal', 'div-h', 'div-v',
              'btn', 'tf', 'cb', 'cp', 'sl', 'dt',
            ],
          },
          {
            id: 't-body',
            component: 'Text',
            text: '# Heading\n\nSafe **bold** <script>alert(1)</script> [evil](javascript:alert(1)) [ok](https://oat.ink)',
          },
          { id: 't-h1', component: 'Text', variant: 'h1', text: 'Title *ital*' },
          { id: 't-cap', component: 'Text', variant: 'caption', text: 'Subcaption' },
          { id: 'img-ok', component: 'Image', url: 'https://oat.ink/logo.png', description: 'Logo', fit: 'contain', variant: 'avatar' },
          { id: 'img-xss', component: 'Image', url: 'javascript:alert(1)', description: 'Evil' },
          { id: 'ico', component: 'Icon', name: 'check' },
          { id: 'vid', component: 'Video', url: 'https://oat.ink/demo.mp4', posterUrl: 'https://oat.ink/p.jpg' },
          { id: 'aud', component: 'AudioPlayer', url: 'https://oat.ink/clip.mp3', description: 'Podcast' },
          { id: 'row', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['row-txt'] },
          { id: 'row-txt', component: 'Text', text: 'In Row', weight: 2 },
          { id: 'list-tmpl', component: 'List', direction: 'horizontal', children: { componentId: 'item-txt', path: '/listItems' } },
          { id: 'item-txt', component: 'Text', text: { '@path': 'label' } },
          { id: 'card', component: 'Card', child: 'card-txt' },
          { id: 'card-txt', component: 'Text', text: 'Inside Card' },
          { id: 'tabs', component: 'Tabs', tabs: [{ title: 'Tab A', child: 'tab-a' }, { title: 'Tab B', child: 'tab-b' }] },
          { id: 'tab-a', component: 'Text', text: 'Panel A' },
          { id: 'tab-b', component: 'Text', text: 'Panel B' },
          { id: 'modal', component: 'Modal', trigger: 'modal-trig', content: 'modal-body' },
          { id: 'modal-trig', component: 'Text', text: 'Open Modal' },
          { id: 'modal-body', component: 'Text', text: 'Modal Body' },
          { id: 'div-h', component: 'Divider' },
          { id: 'div-v', component: 'Divider', axis: 'vertical' },
          { id: 'btn', component: 'Button', label: 'Save', variant: 'primary', icon: 'check', action: { event: { name: 'save' } } },
          { id: 'tf', component: 'TextField', label: 'Name', value: { '@path': '/textInput' }, placeholder: 'Your name' },
          { id: 'cb', component: 'CheckBox', label: 'Accept', value: { '@path': '/checked' } },
          {
            id: 'cp',
            component: 'ChoicePicker',
            label: 'Pick',
            options: [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }],
            value: { '@path': '/choice' },
          },
          { id: 'sl', component: 'Slider', label: 'Volume', min: 0, max: 100, steps: 10, value: { '@path': '/slider' } },
          { id: 'dt', component: 'DateTimeInput', label: 'Date', value: { '@path': '/date' } },
        ],
      },
    });

    const handle = mountSurface(host.getSurface('all-18'), host, container);

    // XSS protections
    assert.equal(container.querySelectorAll('script').length, 0);
    const bodyTextEl = container.querySelector('[data-a2ui-id="t-body"]');
    assert.ok(bodyTextEl.textContent.includes('<script>alert(1)</script>'));
    const links = [...bodyTextEl.querySelectorAll('a')];
    assert.equal(links.length, 1);
    assert.equal(links[0].href, 'https://oat.ink/');
    assert.ok(!bodyTextEl.innerHTML.includes('javascript:'));

    // Image sanitization
    const okImg = container.querySelector('[data-a2ui-id="img-ok"] img');
    assert.equal(okImg.getAttribute('src'), 'https://oat.ink/logo.png');
    assert.equal(okImg.alt, 'Logo');
    assert.equal(okImg.hidden, false);

    const xssImg = container.querySelector('[data-a2ui-id="img-xss"] img');
    assert.equal(xssImg.getAttribute('src'), null);
    assert.equal(xssImg.hidden, true);

    // Verify semantic elements for remaining components
    assert.equal(container.querySelector('[data-a2ui-id="t-h1"][data-a2ui-component]')?.tagName, 'H1');
    assert.equal(container.querySelector('[data-a2ui-id="t-cap"][data-a2ui-component]')?.tagName, 'SMALL');
    assert.ok(container.querySelector('[data-a2ui-id="ico"] svg'));
    assert.equal(container.querySelector('[data-a2ui-id="vid"] video')?.getAttribute('src'), 'https://oat.ink/demo.mp4');
    assert.equal(container.querySelector('[data-a2ui-id="aud"] audio')?.getAttribute('src'), 'https://oat.ink/clip.mp3');
    assert.equal(container.querySelector('[data-a2ui-id="aud"] figcaption')?.textContent, 'Podcast');
    assert.ok(container.querySelector('[data-a2ui-id="row"].ot-a2ui-row'));
    assert.equal(container.querySelector('[data-a2ui-id="row-txt"][data-a2ui-component]')?.dataset.a2uiWeighted, 'true');
    assert.equal(container.querySelectorAll('[data-a2ui-id="list-tmpl"] [data-a2ui-id="item-txt"][data-a2ui-component]').length, 2);
    assert.equal(container.querySelector('[data-a2ui-id="card"][data-a2ui-component]')?.tagName, 'ARTICLE');
    assert.equal(container.querySelector('[data-a2ui-id="div-h"][data-a2ui-component]')?.tagName, 'HR');
    assert.equal(container.querySelector('[data-a2ui-id="div-v"][data-a2ui-component]')?.getAttribute('aria-orientation'), 'vertical');
    assert.equal(container.querySelector('[data-a2ui-id="dt"] input')?.type, 'date');

    handle.dispose();
  });

  it('handles out-of-order streaming with .skeleton placeholder swapping in place', () => {
    const host = new A2UIHost({ catalogs: [basicCatalog] });
    const container = win.document.createElement('div');
    win.document.body.appendChild(container);

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'stream-order',
        components: [
          { id: 'root', component: 'Column', children: ['late-child'] },
        ],
      },
    });
    const handle = mountSurface(host.getSurface('stream-order'), host, container);

    const slot = container.querySelector('.ot-a2ui-slot[data-a2ui-id="late-child"]');
    assert.ok(slot);
    const placeholder = slot.querySelector('.skeleton[data-a2ui-pending="late-child"]');
    assert.ok(placeholder);

    // Late component arrives
    host.processMessage({
      version: A2UI_VERSION,
      updateComponents: {
        surfaceId: 'stream-order',
        components: [
          { id: 'late-child', component: 'Text', text: 'Arrived!' },
        ],
      },
    });

    assert.equal(slot.querySelector('.skeleton'), null);
    assert.equal(slot.textContent, 'Arrived!');
    handle.dispose();
  });

  it('preserves TextField DOM node identity during surgical updateDataModel on sibling and template paths', () => {
    const host = new A2UIHost({ catalogs: [basicCatalog] });
    const container = win.document.createElement('div');
    win.document.body.appendChild(container);

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'surgical',
        dataModel: {
          status: 'Initial',
          rows: [
            { id: 'r1', name: 'Alice' },
            { id: 'r2', name: 'Bob' },
          ],
        },
        components: [
          { id: 'root', component: 'Column', children: ['status-txt', 'list'] },
          { id: 'status-txt', component: 'Text', text: { '@path': '/status' } },
          { id: 'list', component: 'List', children: { componentId: 'row-tf', path: '/rows' } },
          { id: 'row-tf', component: 'TextField', label: 'Row Name', value: { '@path': 'name' } },
        ],
      },
    });
    const handle = mountSurface(host.getSurface('surgical'), host, container);

    const inputsBefore = [...container.querySelectorAll('input')];
    assert.equal(inputsBefore.length, 2);
    const firstInput = inputsBefore[0];
    const secondInput = inputsBefore[1];

    // Type into first input
    firstInput.value = 'Alice Edited';
    firstInput.dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.equal(host.getSurface('surgical').dataModel.get('/rows/0/name'), 'Alice Edited');

    // Update unrelated sibling status and sibling row item
    host.processMessage({
      version: A2UI_VERSION,
      updateDataModel: { surfaceId: 'surgical', path: '/status', value: 'Changed' },
    });
    host.processMessage({
      version: A2UI_VERSION,
      updateDataModel: { surfaceId: 'surgical', path: '/rows/1/name', value: 'Bob Updated' },
    });

    const inputsAfter = [...container.querySelectorAll('input')];
    assert.equal(inputsAfter[0], firstInput);
    assert.equal(inputsAfter[1], secondInput);
    assert.equal(firstInput.value, 'Alice Edited');
    assert.equal(secondInput.value, 'Bob Updated');
    assert.equal(container.querySelector('[data-a2ui-id="status-txt"]')?.textContent, 'Changed');

    handle.dispose();
  });

  it('supports two-way binding + CheckRule aria-invalid / role="alert" and Button a2ui-action', () => {
    const surfaceEl = win.document.createElement('ot-a2ui-surface');
    win.document.body.appendChild(surfaceEl);

    const actions = [];
    surfaceEl.addEventListener('a2ui-action', (e) => actions.push(e.detail));

    surfaceEl.feed({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'form-surf',
        dataModel: { email: '' },
        components: [
          { id: 'root', component: 'Column', children: ['email-tf', 'submit-btn'] },
          {
            id: 'email-tf',
            component: 'TextField',
            label: 'Email',
            value: { '@path': '/email' },
            checks: [
              { condition: { '@call': 'required', args: { value: { '@path': '/email' } } } },
              { condition: { '@call': 'email', args: { value: { '@path': '/email' } } } },
            ],
          },
          {
            id: 'submit-btn',
            component: 'Button',
            label: 'Submit',
            action: { event: { name: 'submit', context: { email: { '@path': '/email' } } } },
            checks: [
              { condition: { '@call': 'required', args: { value: { '@path': '/email' } } } },
              { condition: { '@call': 'email', args: { value: { '@path': '/email' } } } },
            ],
          },
        ],
      },
    });

    const input = surfaceEl.querySelector('input');
    const errEl = surfaceEl.querySelector('small[role="alert"]');
    const btn = surfaceEl.querySelector('button');

    // Initially empty -> invalid and button disabled
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.ok(errEl.id, 'field error gets an id');
    assert.equal(input.getAttribute('aria-describedby'), errEl.id);
    assert.equal(btn.getAttribute('aria-invalid'), null, 'buttons are disabled, not marked invalid');
    assert.equal(errEl.hidden, false);
    assert.equal(errEl.textContent, 'This field is required.');
    assert.equal(btn.disabled, true);

    // Invalid email -> updates alert message
    input.value = 'bad';
    input.dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.equal(errEl.textContent, 'Enter a valid email address.');
    assert.equal(btn.disabled, true);

    // Valid email -> clears aria-invalid, enables button, click dispatches a2ui-action
    input.value = 'ada@oat.ink';
    input.dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.equal(input.getAttribute('aria-invalid'), null);
    assert.equal(input.getAttribute('aria-describedby'), null);
    assert.equal(errEl.hidden, true);
    assert.equal(btn.disabled, false);

    btn.click();
    assert.equal(actions.length, 1);
    assert.equal(actions[0].name, 'submit');
    assert.deepEqual(actions[0].context, { email: 'ada@oat.ink' });
  });

  it('supports Tabs click & arrow-key navigation, Modal <dialog>, ChoicePicker modes, and Slider <output> sync', () => {
    const host = new A2UIHost({ catalogs: [basicCatalog] });
    const container = win.document.createElement('div');
    win.document.body.appendChild(container);

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'interactive',
        dataModel: {
          single: ['a'],
          multi: ['x'],
          chips: ['c1'],
          vol: 25,
        },
        components: [
          { id: 'root', component: 'Column', children: ['tabs', 'modal', 'cp-single', 'cp-multi', 'cp-chips', 'slider'] },
          {
            id: 'tabs',
            component: 'Tabs',
            tabs: [
              { title: 'First', child: 't1' },
              { title: 'Second', child: 't2' },
              { title: 'Third', child: 't3' },
            ],
          },
          { id: 't1', component: 'Text', text: 'C1' },
          { id: 't2', component: 'Text', text: 'C2' },
          { id: 't3', component: 'Text', text: 'C3' },
          { id: 'modal', component: 'Modal', trigger: 'm-trig', content: 'm-content' },
          { id: 'm-trig', component: 'Text', text: 'Trigger' },
          { id: 'm-content', component: 'Text', text: 'Dialog Body' },
          {
            id: 'cp-single',
            component: 'ChoicePicker',
            label: 'Single',
            variant: 'mutuallyExclusive',
            options: [{ label: 'One', value: 'a' }, { label: 'Two', value: 'b' }],
            value: { '@path': '/single' },
          },
          {
            id: 'cp-multi',
            component: 'ChoicePicker',
            label: 'Multi',
            variant: 'multipleSelection',
            options: [{ label: 'X', value: 'x' }, { label: 'Y', value: 'y' }],
            value: { '@path': '/multi' },
          },
          {
            id: 'cp-chips',
            component: 'ChoicePicker',
            label: 'Chips',
            variant: 'multipleSelection',
            displayStyle: 'chips',
            filterable: true,
            options: [{ label: 'React', value: 'c1' }, { label: 'Oat', value: 'c2' }],
            value: { '@path': '/chips' },
          },
          { id: 'slider', component: 'Slider', label: 'Gain', min: 0, max: 100, value: { '@path': '/vol' } },
        ],
      },
    });

    const surface = host.getSurface('interactive');
    const handle = mountSurface(surface, host, container);

    // Tabs click + arrow keys
    const tabBtns = [...container.querySelectorAll('[data-a2ui-id="tabs"] [role="tab"]')];
    const panels = [...container.querySelectorAll('[data-a2ui-id="tabs"] [role="tabpanel"]')];
    assert.equal(tabBtns[0].getAttribute('aria-selected'), 'true');
    assert.equal(panels[0].hidden, false);
    assert.equal(panels[1].hidden, true);

    tabBtns[1].click();
    assert.equal(tabBtns[1].getAttribute('aria-selected'), 'true');
    assert.equal(panels[1].hidden, false);
    assert.equal(panels[0].hidden, true);

    tabBtns[1].dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    assert.equal(tabBtns[2].getAttribute('aria-selected'), 'true');
    assert.equal(panels[2].hidden, false);

    tabBtns[2].dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    assert.equal(tabBtns[1].getAttribute('aria-selected'), 'true');

    tabBtns[1].dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    assert.equal(tabBtns[0].getAttribute('aria-selected'), 'true');

    tabBtns[0].dispatchEvent(new win.KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    assert.equal(tabBtns[2].getAttribute('aria-selected'), 'true');

    // Modal opens and closes <dialog>
    const dialog = container.querySelector('[data-a2ui-id="modal"] dialog');
    const trigger = container.querySelector('[data-a2ui-id="modal"] .ot-a2ui-modal-trigger');
    const closeBtn = dialog.querySelector('footer button');
    assert.equal(dialog.open, false);
    trigger.click();
    assert.equal(dialog.open, true);
    closeBtn.click();
    assert.equal(dialog.open, false);

    // ChoicePicker single
    const singleRadios = [...container.querySelectorAll('[data-a2ui-id="cp-single"] input[type="radio"]')];
    assert.equal(singleRadios[0].checked, true);
    singleRadios[1].checked = true;
    singleRadios[1].dispatchEvent(new win.Event('change', { bubbles: true }));
    assert.deepEqual(surface.dataModel.get('/single'), ['b']);

    // ChoicePicker multi
    const multiBoxes = [...container.querySelectorAll('[data-a2ui-id="cp-multi"] input[type="checkbox"]')];
    assert.equal(multiBoxes[0].checked, true);
    multiBoxes[1].checked = true;
    multiBoxes[1].dispatchEvent(new win.Event('change', { bubbles: true }));
    assert.deepEqual(surface.dataModel.get('/multi'), ['x', 'y']);

    // ChoicePicker chips + filter
    const chipBtns = [...container.querySelectorAll('[data-a2ui-id="cp-chips"] button.ot-a2ui-chip')];
    const searchInput = container.querySelector('[data-a2ui-id="cp-chips"] input[type="search"]');
    assert.equal(chipBtns[0].getAttribute('aria-pressed'), 'true');
    assert.equal(chipBtns[1].getAttribute('aria-pressed'), 'false');
    chipBtns[1].click();
    assert.deepEqual(surface.dataModel.get('/chips'), ['c1', 'c2']);
    assert.equal(chipBtns[1].getAttribute('aria-pressed'), 'true');

    searchInput.value = 'oat';
    searchInput.dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.equal(chipBtns[0].hidden, true);
    assert.equal(chipBtns[1].hidden, false);

    // Slider <output> sync
    const rangeInput = container.querySelector('[data-a2ui-id="slider"] input[type="range"]');
    const output = container.querySelector('[data-a2ui-id="slider"] output');
    assert.equal(rangeInput.value, '25');
    assert.equal(output.textContent, '25');

    rangeInput.value = '75';
    rangeInput.dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.equal(output.textContent, '75');
    assert.equal(surface.dataModel.get('/vol'), 75);

    host.processMessage({
      version: A2UI_VERSION,
      updateDataModel: { surfaceId: 'interactive', path: '/vol', value: 90 },
    });
    assert.equal(rangeInput.value, '90');
    assert.equal(output.textContent, '90');

    handle.dispose();
  });

  it('re-renders formatString ${/pointer} templates when the referenced data changes', () => {
    const surfaceEl = win.document.createElement('ot-a2ui-surface');
    win.document.body.appendChild(surfaceEl);
    surfaceEl.feed({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'tpl-surf',
        dataModel: { pct: 100 },
        components: [
          {
            id: 'root',
            component: 'Text',
            text: { '@call': 'formatString', args: { value: 'Target: ${/pct}%' } },
          },
        ],
      },
    });
    assert.match(surfaceEl.textContent, /Target: 100%/);

    surfaceEl.feed({
      version: A2UI_VERSION,
      updateDataModel: { surfaceId: 'tpl-surf', path: '/pct', value: 40 },
    });
    assert.match(surfaceEl.textContent, /Target: 40%/);
  });

  it('closes a Modal after an action button inside it dispatches', async () => {
    const surfaceEl = win.document.createElement('ot-a2ui-surface');
    win.document.body.appendChild(surfaceEl);
    const actions = [];
    surfaceEl.addEventListener('a2ui-action', (e) => actions.push(e.detail.name));
    surfaceEl.feed({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'modal-surf',
        components: [
          { id: 'root', component: 'Modal', trigger: 'open-btn', content: 'confirm-btn' },
          { id: 'open-btn', component: 'Button', label: 'Open', action: { event: { name: 'noop_open' } } },
          { id: 'confirm-btn', component: 'Button', label: 'Confirm', action: { event: { name: 'confirm' } } },
        ],
      },
    });

    const dialog = surfaceEl.querySelector('dialog');
    surfaceEl.querySelector('button[data-a2ui-id="open-btn"]').click();
    assert.equal(dialog.open, true);

    dialog.querySelector('button[data-a2ui-id="confirm-btn"]').click();
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(actions, ['noop_open', 'confirm']);
    assert.equal(dialog.open, false);
  });
});
