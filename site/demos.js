/**
 * Real A2UI v1.0 payloads for the Playground scenarios and all 28 individual Component showcases.
 */

export const SCENARIOS = {
  coffee: {
    surfaceId: 'coffee-order',
    prompt: 'Order my usual iced oat latte and a warmed croissant at Blue Bottle',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'coffee-order',
          sendDataModel: true,
          components: [
            { id: 'root', component: 'Column', children: ['hdr', 'items', 'div', 'controls', 'footer'] },
          ],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'coffee-order',
          components: [
            { id: 'hdr', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['store-row', 'eta'] },
            { id: 'store-row', component: 'Row', align: 'center', children: ['ic', 'store'] },
            { id: 'ic', component: 'Icon', name: 'coffee' },
            { id: 'store', component: 'Text', variant: 'h4', text: { '@path': '/storeName' } },
            { id: 'eta', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'success', text: { '@path': '/pickupTime' } },
            { id: 'items', component: 'List', children: { componentId: 'item-card', path: '/items' } },
            { id: 'item-card', component: 'Card', child: 'item-row' },
            { id: 'item-row', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['item-col', 'item-price'] },
            { id: 'item-col', component: 'Column', align: 'start', children: ['item-name', 'item-detail'] },
            { id: 'item-name', component: 'Text', text: { '@path': 'name' } },
            { id: 'item-detail', component: 'Text', variant: 'caption', text: { '@path': 'detail' } },
            {
              id: 'item-price',
              component: 'Text',
              text: { '@call': 'formatCurrency', args: { value: { '@path': 'price' }, currency: 'USD' } },
            },
            { id: 'div', component: 'Divider' },
          ],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'coffee-order',
          components: [
            { id: 'controls', component: 'Column', children: ['milk-pick', 'shots', 'name'] },
            {
              id: 'milk-pick',
              component: 'ChoicePicker',
              label: 'Milk preference',
              variant: 'mutuallyExclusive',
              displayStyle: 'chips',
              value: { '@path': '/milk' },
              options: [
                { label: 'Oat milk', value: 'oat' },
                { label: 'Whole milk', value: 'whole' },
                { label: 'Almond milk', value: 'almond' },
              ],
            },
            { id: 'shots', component: 'Slider', label: 'Espresso shots', min: 1, max: 4, steps: 3, value: { '@path': '/shots' } },
            {
              id: 'name',
              component: 'TextField',
              label: 'Name for pickup cup',
              value: { '@path': '/cupName' },
              checks: [{ '@call': 'required', args: { value: { '@path': '/cupName' } } }],
            },
            { id: 'footer', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['total-txt', 'order-btn'] },
            {
              id: 'total-txt',
              component: 'Text',
              text: {
                '@call': 'formatString',
                args: { value: 'Total: **$${/total}** (${/shots} shots)' },
              },
            },
            {
              id: 'order-btn',
              component: 'Button',
              variant: 'primary',
              label: 'Place Order',
              icon: 'check',
              checks: [{ '@call': 'required', args: { value: { '@path': '/cupName' } } }],
              action: {
                event: {
                  name: 'place_coffee_order',
                  context: {
                    cupName: { '@path': '/cupName' },
                    milk: { '@path': '/milk' },
                    shots: { '@path': '/shots' },
                    total: { '@path': '/total' },
                  },
                },
              },
            },
          ],
        },
      },
      {
        version: '1.0',
        updateDataModel: {
          surfaceId: 'coffee-order',
          path: '/',
          value: {
            storeName: 'Blue Bottle Coffee · Ferry Building',
            pickupTime: 'Ready in 8 min',
            milk: ['oat'],
            shots: 2,
            cupName: 'Karan',
            total: 12.75,
            items: [
              { id: '1', name: 'Iced Oat Latte', detail: '12 oz · Double espresso', price: 6.5 },
              { id: '2', name: 'Cardamom Croissant', detail: 'Warmed', price: 6.25 },
            ],
          },
        },
      },
    ],
  },

  dinner: {
    surfaceId: 'dinner-reservation',
    prompt: 'Dinner for four tonight, one vegetarian, somewhere great in SF',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'dinner-reservation',
          sendDataModel: true,
          components: [
            { id: 'root', component: 'Column', children: ['hdr', 'sub', 'div', 'form-body', 'actions'] },
          ],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'dinner-reservation',
          components: [
            { id: 'hdr', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['title-row', 'open-badge'] },
            { id: 'title-row', component: 'Row', align: 'center', children: ['rest-ic', 'rest-name'] },
            { id: 'rest-ic', component: 'Icon', name: 'restaurant' },
            { id: 'rest-name', component: 'Text', variant: 'h4', text: { '@path': '/restaurant' } },
            { id: 'open-badge', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'success', text: { '@path': '/slot' } },
            { id: 'sub', component: 'Text', variant: 'caption', text: { '@path': '/summary' } },
            { id: 'div', component: 'Divider' },
          ],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'dinner-reservation',
          components: [
            { id: 'form-body', component: 'Column', children: ['guests', 'diet', 'row-form'] },
            { id: 'guests', component: 'Slider', label: 'Party size', min: 1, max: 8, steps: 7, value: { '@path': '/guests' } },
            {
              id: 'diet',
              component: 'ChoicePicker',
              label: 'Dietary preferences',
              variant: 'multipleSelection',
              displayStyle: 'chips',
              value: { '@path': '/dietary' },
              options: [
                { label: 'Vegetarian', value: 'vegetarian' },
                { label: 'Vegan', value: 'vegan' },
                { label: 'Gluten-free', value: 'gluten-free' },
                { label: 'Nut-free', value: 'nut-free' },
              ],
            },
            { id: 'row-form', component: 'Row', children: ['date-in', 'email-in'] },
            { id: 'date-in', component: 'DateTimeInput', label: 'Date', enableDate: true, value: { '@path': '/date' }, weight: 1 },
            {
              id: 'email-in',
              component: 'TextField',
              label: 'Confirmation email',
              value: { '@path': '/email' },
              checks: [
                { '@call': 'required', args: { value: { '@path': '/email' } } },
                { '@call': 'email', args: { value: { '@path': '/email' } } },
              ],
              weight: 1.5,
            },
            { id: 'actions', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['party-badge', 'confirm-modal'] },
            {
              id: 'party-badge',
              '@catalogId': 'oat.ink:extended',
              component: 'Badge',
              variant: 'secondary',
              text: { '@call': 'formatString', args: { value: 'Table for ${/guests} · ${/date}' } },
            },
            { id: 'confirm-modal', component: 'Modal', trigger: 'reserve-trigger', content: 'modal-col' },
            {
              id: 'reserve-trigger',
              component: 'Button',
              variant: 'primary',
              label: 'Reserve Table',
              icon: 'calendar',
              checks: [{ '@call': 'email', args: { value: { '@path': '/email' } } }],
              action: {},
            },
            { id: 'modal-col', component: 'Column', children: ['mh', 'mp', 'mbtn'] },
            { id: 'mh', component: 'Text', variant: 'h4', text: 'Confirm Reservation' },
            {
              id: 'mp',
              component: 'Text',
              text: {
                '@call': 'formatString',
                args: { value: 'Book **${/restaurant}** for **${/guests} guests** on `${/date}`? Confirmation will be sent to `${/email}`.' },
              },
            },
            {
              id: 'mbtn',
              component: 'Button',
              variant: 'primary',
              label: 'Confirm Booking',
              icon: 'check',
              action: {
                event: {
                  name: 'confirm_reservation',
                  context: {
                    restaurant: { '@path': '/restaurant' },
                    guests: { '@path': '/guests' },
                    date: { '@path': '/date' },
                    dietary: { '@path': '/dietary' },
                    email: { '@path': '/email' },
                  },
                },
              },
            },
          ],
        },
      },
      {
        version: '1.0',
        updateDataModel: {
          surfaceId: 'dinner-reservation',
          path: '/',
          value: {
            restaurant: 'Nopa · San Francisco',
            slot: '7:30 PM available',
            summary: 'Wood-fired Californian · $$ · 4.8 ★',
            guests: 4,
            date: '2026-12-08',
            dietary: ['vegetarian'],
            email: 'karan@example.com',
          },
        },
      },
    ],
  },

  flight: {
    surfaceId: 'flight-status',
    prompt: 'Check my ANA flight to Tokyo and save window seat 14A',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'flight-status',
          components: [
            { id: 'root', component: 'Column', children: ['hdr', 'route-row', 'tabs', 'note', 'checkin-btn'] },
          ],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'flight-status',
          components: [
            { id: 'hdr', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['flt-left', 'status-badge'] },
            { id: 'flt-left', component: 'Row', align: 'center', children: ['flt-ic', 'flt-num'] },
            { id: 'flt-ic', component: 'Icon', name: 'flight' },
            { id: 'flt-num', component: 'Text', variant: 'h4', text: { '@path': '/flightNumber' } },
            { id: 'status-badge', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'success', text: { '@path': '/status' } },
            { id: 'route-row', component: 'Card', child: 'route-inner' },
            { id: 'route-inner', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['route-txt', 'gate-txt', 'date-txt'] },
            { id: 'route-txt', component: 'Text', text: { '@call': 'formatString', args: { value: '**${/route}**' } } },
            { id: 'gate-txt', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'secondary', text: { '@call': 'formatString', args: { value: 'Gate ${/gate}' } } },
            { id: 'date-txt', component: 'Text', variant: 'caption', text: { '@call': 'formatDate', args: { value: { '@path': '/date' }, format: 'medium' } } },
          ],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'flight-status',
          components: [
            {
              id: 'tabs',
              component: 'Tabs',
              tabs: [
                { title: 'Boarding', child: 'board-txt' },
                { title: 'Baggage', child: 'bag-txt' },
              ],
            },
            { id: 'board-txt', component: 'Text', text: { '@path': '/boarding' } },
            { id: 'bag-txt', component: 'Text', text: { '@path': '/baggage' } },
            {
              id: 'note',
              component: 'TextField',
              label: 'Seat preference (focus stays intact when clicking Patch gate)',
              value: { '@path': '/seatNote' },
            },
            {
              id: 'checkin-btn',
              component: 'Button',
              variant: 'primary',
              label: 'Check In & Save Seat',
              icon: 'check',
              action: {
                event: {
                  name: 'flight_checkin',
                  context: {
                    flight: { '@path': '/flightNumber' },
                    gate: { '@path': '/gate' },
                    seatNote: { '@path': '/seatNote' },
                  },
                },
              },
            },
          ],
        },
      },
      {
        version: '1.0',
        updateDataModel: {
          surfaceId: 'flight-status',
          path: '/',
          value: {
            flightNumber: 'NH 7 · ANA',
            route: 'SFO → NRT',
            date: '2026-12-08',
            gate: 'G92',
            status: 'On Time',
            seatNote: 'Window seat 14A',
            boarding: '11:25 AM · Group 2',
            baggage: '2 checked bags included (23 kg each)',
          },
        },
      },
    ],
  },

  shipping: {
    surfaceId: 'package-tracker',
    prompt: 'Where is my package #7731? Have them leave it at the front door',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'package-tracker',
          components: [{ id: 'root', component: 'Card', child: 'layout' }],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'package-tracker',
          components: [
            {
              id: 'layout',
              component: 'Column',
              children: ['hdr', 'tracking', 'prog', 'steps', 'footer'],
            },
          ],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'package-tracker',
          components: [
            { id: 'hdr', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['pkg-left', 'eta-badge'] },
            { id: 'pkg-left', component: 'Row', align: 'center', children: ['pkg-ic', 'pkg-title'] },
            { id: 'pkg-ic', component: 'Icon', name: 'package' },
            { id: 'pkg-title', component: 'Text', variant: 'h4', text: { '@path': '/title' } },
            { id: 'eta-badge', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'success', text: { '@path': '/eta' } },
            { id: 'tracking', component: 'Text', variant: 'caption', text: { '@path': '/trackingNumber' } },
            { id: 'prog', '@catalogId': 'oat.ink:extended', component: 'Progress', label: 'Delivery progress', max: 100, value: { '@path': '/progress' } },
            {
              id: 'steps',
              '@catalogId': 'oat.ink:extended',
              component: 'Table',
              columns: [
                { key: 'time', label: 'Time' },
                { key: 'location', label: 'Location' },
                { key: 'status', label: 'Event' },
              ],
              rows: { '@path': '/steps' },
            },
            { id: 'footer', component: 'Row', justify: 'end', children: ['notify-btn'] },
            {
              id: 'notify-btn',
              component: 'Button',
              variant: 'primary',
              label: 'Leave at Front Door',
              icon: 'check',
              action: {
                event: {
                  name: 'delivery_instruction',
                  context: {
                    trackingNumber: { '@path': '/trackingNumber' },
                    instruction: 'Leave at front door',
                  },
                },
              },
            },
          ],
        },
      },
      {
        version: '1.0',
        updateDataModel: {
          surfaceId: 'package-tracker',
          path: '/',
          value: {
            title: 'Package #7731 · Out for Delivery',
            eta: 'Arrives by 4:30 PM',
            trackingNumber: '1Z999AA10123456784 · UPS Ground',
            progress: 82,
            steps: [
              { time: '08:12 AM', location: 'San Francisco, CA', status: 'Out for delivery' },
              { time: '04:40 AM', location: 'Oakland Hub, CA', status: 'Arrived at local facility' },
              { time: 'Yesterday', location: 'Portland, OR', status: 'Departed origin facility' },
            ],
          },
        },
      },
    ],
  },
};

/**
 * Simulated agent streaming replies when the user clicks a CTA in the Playground.
 * Demonstrates the full bidirectional loop: User Action -> Agent streams updates + oat:toast.
 */
export function buildAgentReply(action) {
  const { name, surfaceId, context } = action;
  if (name === 'place_coffee_order') {
    const cup = context.cupName || 'Guest';
    const milk = Array.isArray(context.milk) ? context.milk[0] : context.milk || 'oat';
    return [
      {
        version: '1.0',
        updateDataModel: { surfaceId, path: '/pickupTime', value: 'Order #482 · Preparing' },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId,
          components: [
            { id: 'root', component: 'Column', children: ['hdr', 'confirm-alert', 'items', 'div', 'footer'] },
            {
              id: 'confirm-alert',
              '@catalogId': 'oat.ink:extended',
              component: 'Alert',
              variant: 'success',
              title: `Order #482 sent for ${cup}`,
              message: `${context.shots ?? 2} shots with ${milk} milk. Pickup at Ferry Building counter in 8 minutes.`,
            },
            {
              id: 'order-btn',
              component: 'Button',
              variant: 'secondary',
              label: 'Order Placed',
              icon: 'check',
              disabled: true,
              action: {},
            },
          ],
        },
      },
      {
        version: '1.0',
        callRendererFunction: {
          surfaceId,
          functionCallId: `reply-${Date.now()}`,
          callFunction: {
            '@call': 'oat:toast',
            args: { title: 'Agent confirmed', message: `Order #482 placed for ${cup}`, variant: 'success' },
          },
        },
      },
    ];
  }

  if (name === 'confirm_reservation') {
    return [
      {
        version: '1.0',
        updateDataModel: { surfaceId, path: '/slot', value: 'Confirmed · 7:30 PM' },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId,
          components: [
            { id: 'root', component: 'Column', children: ['hdr', 'sub', 'booked-alert', 'div', 'actions'] },
            {
              id: 'booked-alert',
              '@catalogId': 'oat.ink:extended',
              component: 'Alert',
              variant: 'success',
              title: `Table for ${context.guests ?? 4} confirmed`,
              message: `Booked for ${context.date ?? 'tonight'} at 7:30 PM. Confirmation emailed to ${context.email ?? 'you'}.`,
            },
          ],
        },
      },
      {
        version: '1.0',
        callRendererFunction: {
          surfaceId,
          functionCallId: `reply-${Date.now()}`,
          callFunction: {
            '@call': 'oat:toast',
            args: { title: 'Reservation confirmed', message: `Nopa · Table for ${context.guests ?? 4}`, variant: 'success' },
          },
        },
      },
    ];
  }

  if (name === 'flight_checkin') {
    return [
      {
        version: '1.0',
        updateDataModel: { surfaceId, path: '/status', value: 'Checked In' },
      },
      {
        version: '1.0',
        updateDataModel: {
          surfaceId,
          path: '/boarding',
          value: `Boarding pass issued · ${context.seatNote || '14A'} · Group 2`,
        },
      },
      {
        version: '1.0',
        callRendererFunction: {
          surfaceId,
          functionCallId: `reply-${Date.now()}`,
          callFunction: {
            '@call': 'oat:toast',
            args: { title: 'Checked in', message: `Boarding pass saved (${context.seatNote || '14A'})`, variant: 'success' },
          },
        },
      },
    ];
  }

  if (name === 'delivery_instruction') {
    return [
      {
        version: '1.0',
        updateDataModel: { surfaceId, path: '/eta', value: 'Front door requested' },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId,
          components: [
            {
              id: 'layout',
              component: 'Column',
              children: ['hdr', 'tracking', 'instr-alert', 'prog', 'steps'],
            },
            {
              id: 'instr-alert',
              '@catalogId': 'oat.ink:extended',
              component: 'Alert',
              variant: 'success',
              title: 'Delivery note saved',
              message: 'Driver notified: Leave package #7731 at the front door.',
            },
          ],
        },
      },
      {
        version: '1.0',
        callRendererFunction: {
          surfaceId,
          functionCallId: `reply-${Date.now()}`,
          callFunction: {
            '@call': 'oat:toast',
            args: { title: 'Note saved', message: 'Driver will leave package at front door', variant: 'success' },
          },
        },
      },
    ];
  }

  return null;
}

export const COMPONENT_CATEGORIES = [
  'Layout',
  'Navigation & Overlay',
  'Content & Media',
  'Inputs',
  'Data Display',
  'Feedback',
];

/** All 28 individual components with dedicated live demos & prop documentation. */
export const COMPONENT_DOCS = [
  /* ==================== LAYOUT (6) ==================== */
  {
    name: 'Row',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<div class="ot-a2ui-row">',
    desc: 'Horizontal flex container supporting justify, align, and proportional child weight.',
    props: [
      { name: 'children', type: 'ChildList', required: true, desc: 'Static array of IDs or data-model template.' },
      { name: 'justify', type: 'start | center | end | spaceBetween | spaceAround | spaceEvenly', required: false, desc: 'Main-axis distribution.' },
      { name: 'align', type: 'start | center | end | stretch', required: false, desc: 'Cross-axis alignment.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-row',
        components: [
          { id: 'root', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['c1', 'c2', 'c3'] },
          { id: 'c1', component: 'Card', child: 't1', weight: 1 },
          { id: 'c2', component: 'Card', child: 't2', weight: 2 },
          { id: 'c3', component: 'Card', child: 't3', weight: 1 },
          { id: 't1', component: 'Text', text: '**weight: 1**' },
          { id: 't2', component: 'Text', text: '**weight: 2** (grows proportionally)' },
          { id: 't3', component: 'Text', text: '**weight: 1**' },
        ],
      },
    },
  },
  {
    name: 'Column',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<div class="ot-a2ui-column">',
    desc: 'Vertical flex stack for composing forms, sections, and card interiors.',
    props: [
      { name: 'children', type: 'ChildList', required: true, desc: 'Ordered child component IDs or template.' },
      { name: 'justify', type: 'start | center | end | spaceBetween', required: false, desc: 'Vertical distribution.' },
      { name: 'align', type: 'start | center | end | stretch', required: false, desc: 'Horizontal alignment.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-column',
        components: [
          { id: 'root', component: 'Column', children: ['h', 'p', 'b'] },
          { id: 'h', component: 'Text', variant: 'h4', text: 'Vertical Stack' },
          { id: 'p', component: 'Text', text: 'Children stack cleanly using Oat spacing tokens (`--space-3`).' },
          { id: 'b', component: 'Button', variant: 'secondary', label: 'Continue', action: { event: { name: 'continue' } } },
        ],
      },
    },
  },
  {
    name: 'Grid',
    category: 'Layout',
    catalog: 'oat',
    htmlTag: '<div class="row"><div class="col-*">',
    desc: 'Responsive 12-column Oat grid that automatically stacks cleanly on small viewports.',
    props: [
      { name: 'children', type: 'ChildList', required: true, desc: 'Static IDs or template items placed into grid cells.' },
      { name: 'columns', type: 'number', required: false, desc: 'Equal column count (1–12) when spans are omitted.' },
      { name: 'spans', type: 'number[]', required: false, desc: 'Per-child 12-column span array, e.g. [4, 8].' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-grid',
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Grid', spans: [4, 8], children: ['left', 'right'] },
          { id: 'left', component: 'Card', child: 'lt' },
          { id: 'right', component: 'Card', child: 'rt' },
          { id: 'lt', component: 'Text', text: '**.col-4**\nSidebar metrics' },
          { id: 'rt', component: 'Text', text: '**.col-8**\nPrimary content pane — collapses cleanly on mobile.' },
        ],
      },
    },
  },
  {
    name: 'Card',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<article class="card">',
    desc: 'Semantic Oat card surface inheriting --card, --border, --radius-medium, and --shadow-small.',
    props: [
      { name: 'child', type: 'ComponentId', required: true, desc: 'Single root child rendered inside the card.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-card',
        components: [
          { id: 'root', component: 'Card', child: 'body' },
          { id: 'body', component: 'Column', children: ['h', 't'] },
          { id: 'h', component: 'Text', variant: 'h4', text: 'Deployment Summary' },
          { id: 't', component: 'Text', text: 'All 12 allocations passed health checks in `ap-south-1`.' },
        ],
      },
    },
  },
  {
    name: 'List',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<ul class="ot-a2ui-list unstyled">',
    desc: 'Static or data-template list with keyed reconciliation and scoped relative JSON Pointers.',
    props: [
      { name: 'children', type: 'ChildList', required: true, desc: 'Array of IDs or `{ componentId, path }` template.' },
      { name: 'direction', type: 'vertical | horizontal', required: false, desc: 'Scroll axis.' },
      { name: 'align', type: 'start | center | end | stretch', required: false, desc: 'Cross-axis item alignment.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-list',
        dataModel: {
          tasks: [
            { id: '1', title: 'Rotate TLS certificates', owner: 'edge-bot' },
            { id: '2', title: 'Compact ClickHouse partitions', owner: 'db-agent' },
            { id: '3', title: 'Verify offsite Restic snapshot', owner: 'backup-agent' },
          ],
        },
        components: [
          { id: 'root', component: 'List', children: { componentId: 'row', path: '/tasks' } },
          { id: 'row', component: 'Card', child: 'inner' },
          { id: 'inner', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['title', 'owner'] },
          { id: 'title', component: 'Text', text: { '@path': 'title' } },
          { id: 'owner', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'secondary', text: { '@path': 'owner' } },
        ],
      },
    },
  },
  {
    name: 'Divider',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<hr> / role="separator"',
    desc: 'Horizontal native <hr> or vertical ARIA separator line.',
    props: [
      { name: 'axis', type: 'horizontal | vertical', required: false, desc: 'Separator orientation (default horizontal).' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-divider',
        components: [
          { id: 'root', component: 'Column', children: ['top', 'hr', 'bottom'] },
          { id: 'top', component: 'Text', text: 'Section A — Primary metrics' },
          { id: 'hr', component: 'Divider', axis: 'horizontal' },
          { id: 'bottom', component: 'Text', variant: 'caption', text: 'Section B — Audit footer' },
        ],
      },
    },
  },

  /* ==================== NAVIGATION & OVERLAY (3) ==================== */
  {
    name: 'Tabs',
    category: 'Navigation & Overlay',
    catalog: 'basic',
    htmlTag: '<ot-tabs>',
    desc: 'Oat native <ot-tabs> with ARIA tablist/tabpanel wiring and roving arrow-key navigation.',
    props: [
      { name: 'tabs', type: 'Array<{ title: DynamicString, child: ComponentId }>', required: true, desc: 'Ordered tab definitions.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-tabs',
        components: [
          {
            id: 'root',
            component: 'Tabs',
            tabs: [
              { title: 'Logs', child: 't1' },
              { title: 'Latency', child: 't2' },
              { title: 'Config', child: 't3' },
            ],
          },
          { id: 't1', component: 'Text', text: '`12:04:01Z` `200 OK` GET `/v1/health` (1.9ms)' },
          { id: 't2', component: 'Text', text: 'p50: **1.8ms** · p95: **4.2ms** · p99: **9.1ms**' },
          { id: 't3', component: 'Text', text: 'Max connections: `256` · Keep-alive: `60s`' },
        ],
      },
    },
  },
  {
    name: 'Modal',
    category: 'Navigation & Overlay',
    catalog: 'basic',
    htmlTag: '<dialog>',
    desc: 'Native HTML <dialog> modal with Oat @starting-style transitions and Esc/backdrop dismissal.',
    props: [
      { name: 'trigger', type: 'ComponentId', required: true, desc: 'Component that opens the dialog on click.' },
      { name: 'content', type: 'ComponentId', required: true, desc: 'Component tree rendered inside <dialog>.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-modal',
        components: [
          { id: 'root', component: 'Modal', trigger: 'trig', content: 'body' },
          { id: 'trig', component: 'Button', variant: 'primary', label: 'Open Native <dialog>', action: {} },
          { id: 'body', component: 'Column', children: ['mh', 'mp'] },
          { id: 'mh', component: 'Text', variant: 'h4', text: 'Native HTML Dialog' },
          { id: 'mp', component: 'Text', text: 'Styled purely by Oat `dialog.css` — zero JS modal dependencies. Press **Esc** or click Close.' },
        ],
      },
    },
  },
  {
    name: 'Dropdown',
    category: 'Navigation & Overlay',
    catalog: 'oat',
    htmlTag: '<ot-dropdown> + <menu popover>',
    desc: 'Oat <ot-dropdown> popover menu with auto-flip positioning, keyboard navigation, and A2UI action dispatch.',
    props: [
      { name: 'label', type: 'DynamicString', required: true, desc: 'Trigger button text.' },
      { name: 'items', type: 'Array<{ label: DynamicString, action: Action }>', required: true, desc: 'Menu items executing A2UI actions.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-dropdown',
        components: [
          {
            id: 'root',
            '@catalogId': 'oat.ink:extended',
            component: 'Dropdown',
            label: 'Cluster Actions ▾',
            items: [
              { label: 'Export JSON Snapshot', action: { event: { name: 'export_snapshot' } } },
              { label: 'Purge Edge Cache', action: { event: { name: 'purge_cache' } } },
              { label: 'Rotate API Token', action: { event: { name: 'rotate_token' } } },
            ],
          },
        ],
      },
    },
  },

  /* ==================== CONTENT & MEDIA (5) ==================== */
  {
    name: 'Text',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<h1>..<h5> / <p> / <small>',
    desc: 'Displays headings, body prose, captions, and safe zero-innerHTML Markdown.',
    props: [
      { name: 'text', type: 'DynamicString', required: true, desc: 'Text or Markdown string (bound via literal, @path, or @call).' },
      { name: 'variant', type: 'h1..h5 | body | caption', required: false, desc: 'Semantic HTML tag variant.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-text',
        components: [
          { id: 'root', component: 'Column', children: ['h', 'b', 'c'] },
          { id: 'h', component: 'Text', variant: 'h3', text: 'Safe Zero-innerHTML Markdown' },
          { id: 'b', component: 'Text', text: 'Supports **bold**, *italic*, `inline code`, lists, and sanitized [links](https://a2ui.org).' },
          { id: 'c', component: 'Text', variant: 'caption', text: 'Caption variant renders semantic <small class="text-light">.' },
        ],
      },
    },
  },
  {
    name: 'Image',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<figure><img loading="lazy">',
    desc: 'Lazy-loaded image with protocol sanitization, object-fit mapping, and avatar/feature size variants.',
    props: [
      { name: 'url', type: 'DynamicString', required: true, desc: 'Image URL (blocks javascript: and unsafe schemes).' },
      { name: 'description', type: 'DynamicString', required: false, desc: 'Accessible alt text.' },
      { name: 'fit', type: 'contain | cover | fill | none | scaleDown', required: false, desc: 'CSS object-fit.' },
      { name: 'variant', type: 'icon | avatar | smallFeature | mediumFeature | largeFeature | header', required: false, desc: 'Preset dimensions.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-image',
        components: [
          { id: 'root', component: 'Row', align: 'center', children: ['img', 'txt'] },
          {
            id: 'img',
            component: 'Image',
            url: './assets/oat-mark.svg',
            description: 'Oat UI mark',
            variant: 'avatar',
            fit: 'contain',
          },
          { id: 'txt', component: 'Text', text: '**Avatar variant** with `sanitizeUrl` protocol allowlisting.' },
        ],
      },
    },
  },
  {
    name: 'Icon',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<span class="ot-a2ui-icon"><svg>',
    desc: 'Crisp inline SVG icons constructed via createElementNS (zero innerHTML, extensible via registerIcon).',
    props: [
      { name: 'name', type: 'DynamicString', required: true, desc: 'Icon name (check, alert, info, bolt, shield, flight, copy, search, settings, etc.).' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-icon',
        components: [
          { id: 'root', component: 'Row', align: 'center', children: ['i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7'] },
          { id: 'i1', component: 'Icon', name: 'check' },
          { id: 'i2', component: 'Icon', name: 'bolt' },
          { id: 'i3', component: 'Icon', name: 'shield' },
          { id: 'i4', component: 'Icon', name: 'flight' },
          { id: 'i5', component: 'Icon', name: 'search' },
          { id: 'i6', component: 'Icon', name: 'settings' },
          { id: 'i7', component: 'Icon', name: 'mail' },
        ],
      },
    },
  },
  {
    name: 'Video',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<figure><video controls>',
    desc: 'Native HTML5 video player with sanitized media & poster URLs.',
    props: [
      { name: 'url', type: 'DynamicString', required: true, desc: 'Sanitized video source URL.' },
      { name: 'posterUrl', type: 'DynamicString', required: false, desc: 'Optional poster frame URL.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-video',
        components: [
          { id: 'root', component: 'Column', children: ['v', 'cap'] },
          { id: 'v', component: 'Video', url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4' },
          { id: 'cap', component: 'Text', variant: 'caption', text: 'Native <video controls preload="metadata"> element.' },
        ],
      },
    },
  },
  {
    name: 'AudioPlayer',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<figure><audio controls>',
    desc: 'Native HTML5 audio player with accessible <figcaption> description.',
    props: [
      { name: 'url', type: 'DynamicString', required: true, desc: 'Sanitized audio source URL.' },
      { name: 'description', type: 'DynamicString', required: false, desc: 'Track title or caption.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-audio',
        components: [
          {
            id: 'root',
            component: 'AudioPlayer',
            url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3',
            description: 'Sample CC0 audio clip rendered with native browser controls.',
          },
        ],
      },
    },
  },

  /* ==================== INPUTS (7) ==================== */
  {
    name: 'Button',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<button>',
    desc: 'Oat button supporting variants, icons, CheckRule disabling, href/copy shortcuts, and async A2UI actions.',
    props: [
      { name: 'action', type: 'Action', required: true, desc: 'Dispatches `action.event` or `action.functionCall`.' },
      { name: 'label / child', type: 'DynamicString | ComponentId', required: false, desc: 'Button text or child component.' },
      { name: 'variant', type: 'primary | secondary | danger | outline | borderless', required: false, desc: 'Maps to Oat button styles.' },
      { name: 'icon / copy / href', type: 'string', required: false, desc: 'Optional icon, clipboard copy, or sanitized external link.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-button',
        components: [
          { id: 'root', component: 'Row', children: ['b1', 'b2', 'b3', 'b4'] },
          { id: 'b1', component: 'Button', variant: 'primary', label: 'Deploy', icon: 'bolt', action: { event: { name: 'deploy' } } },
          { id: 'b2', component: 'Button', variant: 'secondary', label: 'Copy SHA', icon: 'copy', copy: '8f4745b', action: {} },
          { id: 'b3', component: 'Button', variant: 'outline', label: 'Docs', icon: 'externalLink', href: 'https://a2ui.org', action: {} },
          { id: 'b4', component: 'Button', variant: 'danger', label: 'Rollback', icon: 'trash', action: { event: { name: 'rollback' } } },
        ],
      },
    },
  },
  {
    name: 'TextField',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<label> + <input> / <textarea>',
    desc: 'Two-way JSON-Pointer bound input with live CheckRule validation driving Oat aria-invalid styling.',
    props: [
      { name: 'label', type: 'DynamicString', required: true, desc: 'Accessible field label.' },
      { name: 'value', type: 'DynamicString', required: true, desc: 'Two-way bound `@path`.' },
      { name: 'variant', type: 'shortText | longText | number | obscured', required: false, desc: 'Input control type.' },
      { name: 'checks', type: 'CheckRule[]', required: false, desc: 'Live validation rules (`required`, `email`, `length`, `regex`, `numeric`).' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-textfield',
        dataModel: { email: 'not-an-email' },
        components: [
          {
            id: 'root',
            component: 'TextField',
            label: 'Work email (type a valid email to clear the error)',
            placeholder: 'you@company.com',
            value: { '@path': '/email' },
            checks: [
              { '@call': 'required', args: { value: { '@path': '/email' } } },
              { '@call': 'email', args: { value: { '@path': '/email' } } },
            ],
          },
        ],
      },
    },
  },
  {
    name: 'CheckBox',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<label><input type="checkbox">',
    desc: 'Two-way boolean checkbox styled automatically by Oat label:has(input[type=checkbox]).',
    props: [
      { name: 'label', type: 'DynamicString', required: true, desc: 'Checkbox label.' },
      { name: 'value', type: 'DynamicBoolean', required: true, desc: 'Two-way bound boolean `@path`.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-checkbox',
        dataModel: { rolling: true },
        components: [
          { id: 'root', component: 'CheckBox', label: 'Enable zero-downtime rolling deploys', value: { '@path': '/rolling' } },
        ],
      },
    },
  },
  {
    name: 'Switch',
    category: 'Inputs',
    catalog: 'oat',
    htmlTag: '<input type="checkbox" role="switch">',
    desc: 'Native Oat toggle switch with two-way boolean binding and CheckRule validation.',
    props: [
      { name: 'label', type: 'DynamicString', required: true, desc: 'Toggle label.' },
      { name: 'value', type: 'DynamicBoolean', required: true, desc: 'Two-way bound boolean `@path`.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-switch',
        dataModel: { autoHeal: true },
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Switch', label: 'Auto-restart unhealthy allocations', value: { '@path': '/autoHeal' } },
        ],
      },
    },
  },
  {
    name: 'ChoicePicker',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<fieldset> radios / checkboxes / chips',
    desc: 'Single or multi-select picker supporting radio groups, checkboxes, toggleable chips, and live filtering.',
    props: [
      { name: 'options', type: 'Array<{ label: DynamicString, value: string }>', required: true, desc: 'Selectable options.' },
      { name: 'value', type: 'DynamicStringList', required: true, desc: 'Two-way bound string[] `@path`.' },
      { name: 'variant', type: 'mutuallyExclusive | multipleSelection', required: false, desc: 'Single vs multi selection.' },
      { name: 'displayStyle / filterable', type: 'checkbox | chips / boolean', required: false, desc: 'Visual mode and search filter.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-choicepicker',
        dataModel: { regions: ['ap-south-1'] },
        components: [
          {
            id: 'root',
            component: 'ChoicePicker',
            label: 'Target deployment regions',
            variant: 'multipleSelection',
            displayStyle: 'chips',
            filterable: true,
            value: { '@path': '/regions' },
            options: [
              { label: 'ap-south-1 (Mumbai)', value: 'ap-south-1' },
              { label: 'us-east-1 (Virginia)', value: 'us-east-1' },
              { label: 'eu-central-1 (Frankfurt)', value: 'eu-central-1' },
              { label: 'ap-northeast-1 (Tokyo)', value: 'ap-northeast-1' },
            ],
          },
        ],
      },
    },
  },
  {
    name: 'Slider',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<input type="range"> + <output>',
    desc: 'Numeric range slider synced with a live monospace <output> readout.',
    props: [
      { name: 'value', type: 'DynamicNumber', required: true, desc: 'Two-way bound numeric `@path`.' },
      { name: 'min / max / steps', type: 'number', required: false, desc: 'Range bounds and step count.' },
      { name: 'label', type: 'DynamicString', required: false, desc: 'Slider label.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-slider',
        dataModel: { replicas: 6 },
        components: [
          { id: 'root', component: 'Slider', label: 'Worker Replicas', min: 1, max: 16, steps: 15, value: { '@path': '/replicas' } },
        ],
      },
    },
  },
  {
    name: 'DateTimeInput',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<input type="date|time|datetime-local">',
    desc: 'Native browser date, time, or datetime-local picker bound to an ISO string.',
    props: [
      { name: 'value', type: 'DynamicString', required: true, desc: 'Two-way bound date/time string `@path`.' },
      { name: 'enableDate / enableTime', type: 'boolean', required: false, desc: 'Chooses date, time, or datetime-local.' },
      { name: 'min / max', type: 'string', required: false, desc: 'Optional ISO bounds.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-datetime',
        dataModel: { window: '2026-12-01' },
        components: [
          { id: 'root', component: 'DateTimeInput', label: 'Maintenance window date', enableDate: true, value: { '@path': '/window' } },
        ],
      },
    },
  },

  /* ==================== DATA DISPLAY (4) ==================== */
  {
    name: 'Table',
    category: 'Data Display',
    catalog: 'oat',
    htmlTag: '<div class="table"><table>',
    desc: 'Semantic Oat data table reactively bound to an array path in the surface data model.',
    props: [
      { name: 'columns', type: 'Array<{ key: string, label: DynamicString }>', required: true, desc: 'Column headers and row object keys.' },
      { name: 'rows', type: 'DynamicValue<Record[]>', required: true, desc: 'Bound array of row records.' },
      { name: 'caption', type: 'DynamicString', required: false, desc: 'Optional accessible table caption.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-table',
        dataModel: {
          services: [
            { name: 'api-gateway', region: 'ap-south-1', p99: '12ms', status: 'healthy' },
            { name: 'worker-pool', region: 'ap-south-1', p99: '44ms', status: 'healthy' },
            { name: 'clickhouse', region: 'eu-central-1', p99: '81ms', status: 'healthy' },
          ],
        },
        components: [
          {
            id: 'root',
            '@catalogId': 'oat.ink:extended',
            component: 'Table',
            caption: 'Production Services',
            columns: [
              { key: 'name', label: 'Service' },
              { key: 'region', label: 'Region' },
              { key: 'p99', label: 'p99 Latency' },
              { key: 'status', label: 'Status' },
            ],
            rows: { '@path': '/services' },
          },
        ],
      },
    },
  },
  {
    name: 'Badge',
    category: 'Data Display',
    catalog: 'oat',
    htmlTag: '<span class="badge">',
    desc: 'Compact Oat status pill supporting primary, secondary, success, warning, danger, and outline variants.',
    props: [
      { name: 'text', type: 'DynamicString', required: true, desc: 'Pill text.' },
      { name: 'variant', type: 'primary | secondary | success | warning | danger', required: false, desc: 'Semantic color.' },
      { name: 'outline', type: 'boolean', required: false, desc: 'Bordered transparent variant.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-badge',
        components: [
          { id: 'root', component: 'Row', children: ['b1', 'b2', 'b3', 'b4', 'b5'] },
          { id: 'b1', '@catalogId': 'oat.ink:extended', component: 'Badge', text: 'Default' },
          { id: 'b2', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'secondary', text: 'Secondary' },
          { id: 'b3', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'success', text: 'Healthy' },
          { id: 'b4', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'warning', text: 'Degraded' },
          { id: 'b5', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'danger', text: 'Critical' },
        ],
      },
    },
  },
  {
    name: 'Progress',
    category: 'Data Display',
    catalog: 'oat',
    htmlTag: '<progress>',
    desc: 'Native HTML <progress> bar styled by Oat progress.css (indeterminate when value is omitted).',
    props: [
      { name: 'value', type: 'DynamicNumber', required: false, desc: 'Current value; omit for indeterminate.' },
      { name: 'max', type: 'number', required: false, desc: 'Maximum value (default 100).' },
      { name: 'label', type: 'DynamicString', required: false, desc: 'Optional descriptive label.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-progress',
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Progress', label: 'Nightly Restic Backup (74%)', value: 74, max: 100 },
        ],
      },
    },
  },
  {
    name: 'Meter',
    category: 'Data Display',
    catalog: 'oat',
    htmlTag: '<meter>',
    desc: 'Native HTML <meter> automatically shifting green/amber/red via optimum, low, and high thresholds.',
    props: [
      { name: 'value', type: 'DynamicNumber', required: true, desc: 'Measured value.' },
      { name: 'min / max / low / high / optimum', type: 'number', required: false, desc: 'Semantic threshold bounds.' },
      { name: 'label', type: 'DynamicString', required: false, desc: 'Optional descriptive label.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-meter',
        components: [
          { id: 'root', component: 'Column', children: ['m1', 'm2'] },
          { id: 'm1', '@catalogId': 'oat.ink:extended', component: 'Meter', label: 'CPU Headroom (Optimal — 32%)', value: 0.32, min: 0, max: 1, low: 0.5, high: 0.8, optimum: 0.2 },
          { id: 'm2', '@catalogId': 'oat.ink:extended', component: 'Meter', label: 'Disk Pressure (Warning — 72%)', value: 0.72, min: 0, max: 1, low: 0.5, high: 0.85, optimum: 0.2 },
        ],
      },
    },
  },

  /* ==================== FEEDBACK (3) ==================== */
  {
    name: 'Alert',
    category: 'Feedback',
    catalog: 'oat',
    htmlTag: '<div role="alert" data-variant>',
    desc: 'Oat semantic callout banner with left accent bar for info, success, warning, and danger notices.',
    props: [
      { name: 'message', type: 'DynamicString', required: true, desc: 'Alert body text.' },
      { name: 'title', type: 'DynamicString', required: false, desc: 'Optional bold heading.' },
      { name: 'variant', type: 'info | success | warning | danger', required: false, desc: 'Visual severity.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-alert',
        components: [
          { id: 'root', component: 'Column', children: ['a1', 'a2', 'a3'] },
          { id: 'a1', '@catalogId': 'oat.ink:extended', component: 'Alert', variant: 'success', title: 'Backup complete', message: '4.2 GB synced to S3 in 11s.' },
          { id: 'a2', '@catalogId': 'oat.ink:extended', component: 'Alert', variant: 'warning', title: 'High memory watermark', message: 'Redis node-02 reached 82% RAM.' },
          { id: 'a3', '@catalogId': 'oat.ink:extended', component: 'Alert', variant: 'danger', title: 'Deployment paused', message: 'Canary error rate exceeded 2% threshold.' },
        ],
      },
    },
  },
  {
    name: 'Accordion',
    category: 'Feedback',
    catalog: 'oat',
    htmlTag: '<details><summary>',
    desc: 'Zero-JS native HTML <details>/<summary> accordion animated smoothly by Oat accordion.css.',
    props: [
      { name: 'items', type: 'Array<{ title: DynamicString, child: ComponentId, open?: boolean }>', required: true, desc: 'Collapsible panels.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-accordion',
        components: [
          {
            id: 'root',
            '@catalogId': 'oat.ink:extended',
            component: 'Accordion',
            items: [
              { title: 'Why Light DOM instead of Shadow DOM?', child: 'a1', open: true },
              { title: 'Does it work without a build step?', child: 'a2' },
            ],
          },
          { id: 'a1', component: 'Text', text: 'Oat styles semantic tags globally via CSS `@layer` rules. Light DOM inherits your app theme and `data-theme="dark"` automatically.' },
          { id: 'a2', component: 'Text', text: 'Yes — load `oat.min.css`, `oat-a2ui.min.css`, and `oat-a2ui.min.js` directly via `<script type="module">`.' },
        ],
      },
    },
  },
  {
    name: 'Skeleton',
    category: 'Feedback',
    catalog: 'oat',
    htmlTag: '<div role="status" class="skeleton">',
    desc: 'Smooth Oat CSS shimmer placeholder used standalone or automatically for pending streaming slots.',
    props: [
      { name: 'lines', type: 'number', required: false, desc: 'Number of stacked shimmer bars (default 1).' },
      { name: 'width / height', type: 'string', required: false, desc: 'Optional CSS dimensions.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-skeleton',
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Skeleton', lines: 3, height: '16px' },
        ],
      },
    },
  },
];

export const START_SNIPPETS = {
  agent: {
    title: 'setup-oat-a2ui.md (Copy into Claude Code, Codex, Antigravity, or Cursor)',
    code: `Add generative UI to this app with A2UI 1.0 and oat-a2ui, so my agent answers with interactive, zero-bloat semantic HTML styled by Oat UI (oat.ink).

1. Install Oat UI and oat-a2ui (zero runtime dependencies):
   npm install @knadh/oat oat-a2ui

2. Include Oat CSS/JS and the thin oat-a2ui stylesheet in the page:
   <link rel="stylesheet" href="node_modules/@knadh/oat/oat.min.css" />
   <link rel="stylesheet" href="node_modules/oat-a2ui/src/styles/oat-a2ui.css" />
   <script src="node_modules/@knadh/oat/oat.min.js" defer></script>

3. Register the Web Components once at startup:
   import { defineOatA2UI, createActionPoster } from 'oat-a2ui';
   defineOatA2UI(); // registers <ot-a2ui-surface> and <ot-a2ui-inspector>

4. Mount a surface where the agent responds and wire actions back to your agent endpoint:
   <ot-a2ui-surface id="agent-ui" src="/api/agent/stream"></ot-a2ui-surface>
   createActionPoster(document.querySelector('#agent-ui').host, '/api/agent/action');

5. To expose custom app components safely, compose a catalog with createCatalog({ id, extends: [basicCatalog, oatCatalog], components, overrides }) and export its A2UI 1.0 schema with exportA2UICatalog(catalog) for your agent prompt or SkillGenerator.

Reference catalog (live A2UI 1.0 JSON Schema):
https://mr-karan.github.io/oat-a2ui/catalog.json`,
  },
  html: {
    title: 'index.html (Zero build step)',
    code: `<!doctype html>
<html lang="en">
<head>
  <link rel="stylesheet" href="https://unpkg.com/@knadh/oat/oat.min.css" />
  <link rel="stylesheet" href="https://mr-karan.github.io/oat-a2ui/assets/oat-a2ui.min.css" />
  <script src="https://unpkg.com/@knadh/oat/oat.min.js" defer></script>
</head>
<body>
  <main class="container">
    <ot-a2ui-surface id="ui" src="/api/agent/stream"></ot-a2ui-surface>
  </main>

  <script type="module">
    import { defineOatA2UI } from 'https://mr-karan.github.io/oat-a2ui/assets/oat-a2ui.min.js';
    defineOatA2UI();

    document.querySelector('#ui').addEventListener('a2ui-action', (e) => {
      console.log('User action:', e.detail);
    });
  </script>
</body>
</html>`,
  },
  ts: {
    title: 'agent-ui.ts (Programmatic Host + Custom Catalog + SSE/WS)',
    code: `import {
  createOatA2UIHost,
  createCatalog,
  basicCatalog,
  oatCatalog,
  exportA2UICatalog,
  connectSSE,
  createActionPoster,
} from 'oat-a2ui';

// Compose Basic + Oat Extended + your own domain components
const appCatalog = createCatalog({
  id: 'myapp.dev:genui@1',
  extends: [basicCatalog, oatCatalog],
  components: {
    // Register custom Light-DOM Oat components here
  },
});

const host = createOatA2UIHost({
  target: document.querySelector('#agent-root')!,
  catalogs: [appCatalog],
});

// Stream agent_to_renderer messages & POST renderer_to_agent actions back
const sse = connectSSE(host, '/api/agent/stream');
const stopPosting = createActionPoster(host, '/api/agent/action');

// Export A2UI v1.0 catalog.json for LLM system prompts / SkillGenerator
const catalogJson = exportA2UICatalog(appCatalog);`,
  },
};
