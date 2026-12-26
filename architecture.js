// Each column is one step. A nested array offers alternate components at that step.
(() => {
  const node = (icon, title, note, action, description) => ({ icon, title, note, action, description });
  const checkoutViews = [
    node('react', 'Storefront', 'React', 'Check out the shared cart', 'The storefront sends the cart and delivery PIN to the Pages Function.'),
    node('threedotjs', '3D mall', 'Three.js', 'Check out the shared cart', 'The 3D mall sends the same basket, even if the shopper switched views.')
  ];
  const garden = node('threedotjs', 'Garden trail', 'React + Three.js', 'Open a garden trail', 'The trail asks FastAPI for the plants in the chosen garden. Visitors can explore without signing in.');
  const quiz = node('react', 'Quiz', 'React', 'Submit a quiz', 'The quiz sends the learner’s answers and garden name to FastAPI.');
  const flows = {
    market: {
      'Checkout': [
        checkoutViews,
        node('cloud', 'Pages Function', 'Cloudflare', 'Keep the session on the storefront', 'The Pages Function forwards the cart to the Go API so the browser can keep its session cookie on the storefront domain.'),
        node('go', 'Go API', 'Render', 'Check the order before saving', 'Go checks stock and prices, uses the delivery PIN to calculate shipping, then writes the order to PostgreSQL.'),
        node('postgresql', 'PostgreSQL', 'Supabase', 'Track payment status', 'Both shopping views share one order record. Staff can now track the order and update its payment status.')
      ],
      'Catalog': [
        [
          node('react', 'Storefront', 'React', 'Open the catalog', 'The storefront asks Cloudflare’s edge cache for products to fill the shopping grid.'),
          node('threedotjs', '3D mall', 'Three.js', 'Open the catalog', 'The 3D mall asks the same edge cache for products to place on its shelves.')
        ],
        node('cloud', 'Edge cache', 'Cloudflare', 'Refresh an expired catalog', [
          'After 60 seconds, the edge can check Redis for a saved copy of the catalog.',
          'If the snapshot is missing or Redis is unavailable, the Pages Function asks the Go API for the live catalog.'
        ]),
        [node('redis', 'Snapshot', 'Redis', 'Load the product list', 'Redis returns the last saved products so shoppers can browse while the origin refreshes.'),
         node('go', 'Live catalog', 'Go fallback', 'Load the product list', 'The Go API returns live product records when the saved copy is unavailable.')],
        node('screen', 'Product view', 'Shared catalog', 'Display the catalog', 'The product grid and the 3D shelves now show the same items. Checkout checks prices and stock again.')
      ]
    },
    botanists: {
      'Garden catalog': [
        garden,
        node('fastapi', 'FastAPI', 'Public catalog', 'Find the plant list', [
          'FastAPI looks for this garden’s plants in Redis first.',
          'If the cache can’t supply the list, FastAPI queries PostgreSQL.'
        ]),
        [node('redis', 'Redis', 'Cache hit', 'Prepare the plant stop', 'A cache hit gives the trail its plant details without a database read.'),
         node('postgresql', 'PostgreSQL', 'Fallback', 'Prepare the plant stop', 'On a cache miss, the database supplies the plant records the trail needs.')],
        node('cube', 'Plant stop', 'Models + audio', 'Explore the plant', 'The trail combines the description with a 3D model and narration. For Tulsi, it loads the matching model and audio files.')
      ],
      'Quiz progress': [
        quiz,
        node('fastapi', 'FastAPI', 'Account + attempt', 'Save the attempt', 'FastAPI links the answers to the signed-in learner and garden, then saves the attempt in PostgreSQL.'),
        node('postgresql', 'PostgreSQL', 'Saved progress', 'Prepare the results email', 'The app reads the saved score and garden name to create the learner’s email summary.'),
        node('mail', 'Results', 'Resend', 'Deliver the score', 'Resend emails the result. The learner can return to the same garden later and still see their progress.')
      ]
    },
    farm: {
      'Growth forecast': [
        node('controls', 'Conditions', '10+ inputs', 'Set up a growing scenario', 'The grower chooses a crop and sends conditions like temperature and humidity to the simulation.'),
        node('compute', 'Simulation', '10 crop types', 'Estimate daily growth', 'The model uses the crop and growing conditions to project growth for each day.'),
        node('chart', 'Comparison', 'Recharts', 'Compare growing conditions', 'The charts show how the estimated harvest changes between setups. The planner uses these estimates to compare costs and returns.'),
        node('calendar', 'ROI planner', 'Five years', 'Estimate the break-even point', 'The grower can compare five years of projected profit before deciding which equipment to buy.')
      ],
      'Daily schedule': [
        node('react', 'Farm plan', 'React', 'Describe the farm', 'The grower selects a crop and setup. The app sends those choices to a Supabase Edge Function.'),
        node('cloud', 'Edge Function', 'Supabase', 'Ask for a care plan', 'The function gives Gemini the farm settings and asks for daily tasks suited to that setup.'),
        node('compute', 'Gemini', 'Task suggestions', 'Review suggested tasks', 'Gemini suggests tasks for the grower to review, such as checking the nutrient solution in an indoor rack.'),
        node('calendar', 'Calendar', 'ICS export', 'Add tasks to a calendar', 'The grower can export the schedule as an ICS file and open it in a calendar app.')
      ]
    },
    studio: {
      'Member publishing': [
        node('calendar', 'Calendar', 'Private drafts', 'Set the writing brief', 'The member chooses a date, post type and audience. The writer uses those choices alongside the member’s notes.'),
        node('compute', 'AI writer', 'Workers AI', 'Draft the post', 'The writer turns the notes into a draft and suggests a graphic. The browser builds a preview from both.'),
        node('screen', 'Preview', 'Canvas', 'Review before publishing', 'The member checks the words and image. When they choose Publish now, Studio verifies the session and draft version.'),
        node('exchange', 'LinkedIn API', 'Publish now', 'Publish to the right profile', 'The Worker sends the reviewed text and optional image to LinkedIn using the signed-in member’s connection.')
      ],
      'Member access': [
        node('mail', 'Invitation', 'Single use', 'Accept an invitation', 'A new member opens a single-use link and signs in with LinkedIn. The invitation expires after 24 hours.'),
        node('exchange', 'LinkedIn', 'OAuth 2.0', 'Connect the profile', 'LinkedIn confirms the member’s identity and permissions. Studio links the profile to a private workspace.'),
        node('database', 'Cloudflare D1', 'Per member', 'Keep drafts separate', 'Studio uses the member’s identity to load only their workspace and check whether access is still active.'),
        node('controls', 'Access control', 'Owner only', 'Manage workspace access', 'The owner can revoke access across sessions. Removing a workspace leaves posts already on LinkedIn intact.')
      ],
      'My schedule': [
        node('calendar', 'Draft job', 'GitHub Actions', 'Prepare a draft', 'The scheduled job creates the day’s draft and emails me a private link to review it.'),
        node('mail', 'Email review', 'Resend', 'Review the draft', 'I can edit, regenerate, reject or approve the draft. Studio records my decision for that version.'),
        node('database', 'Approval', 'Cloudflare D1', 'Check the approved version', 'An edit clears approval. At publish time the job can claim only the exact version I approved.'),
        node('exchange', 'Publication', '9 AM IST', 'Publish or skip', 'At the scheduled time, the job sends the approved post to LinkedIn. Without approval it skips publication.')
      ]
    },
    pocketful: {
      'Redemptions': [
        node('calendar', 'Scheduled job', 'Go', 'Prevent overlapping runs', 'Before preparing a redemption file, the Go job asks Redis for a lock so a retry can’t start a second export.'),
        node('redis', 'Redis lock', 'Concurrency', 'Allow one job to continue', 'Redis grants the lock to one run. That job can now check whether an earlier run already created the file.'),
        node('go', 'Generate file', 'Duplicate check + export', 'Build the delivery file', 'The job checks for an existing export. If none exists, it creates the early pay-in CSV and schedules email delivery.'),
        node('mail', 'File delivery', 'Scheduled email', 'Send the file once', 'The email carries the CSV attachment. The lock covers overlapping jobs and the file check catches later retries.')
      ],
      'Worker pool': [
        node('layers', 'Securities', 'Reference data', 'Distribute the records', 'A background job sends securities that need reference values to a pool of Go workers.'),
        node('go', 'Go workers', 'Pool of 50', 'Run lookups in parallel', 'Up to 50 workers look up independent records in Redis, limiting how much work runs at once.'),
        node('redis', 'Redis', 'Parallel reads', 'Group the results', 'Workers combine the reference values with each security and send the updated records to PostgreSQL in batches.'),
        node('postgresql', 'PostgreSQL', 'Bulk upserts', 'Save the batch', 'PostgreSQL inserts new securities and updates existing ones without a separate write for every record.')
      ],
      'UPI AutoPay': [
        node('calendar', 'Recurring order', 'Up to 600 payments', 'Find the linked mandate', 'The recurring order uses its mandate ID to look up the investor’s payment authorization in PostgreSQL.'),
        node('postgresql', 'Mandate lookup', 'PostgreSQL', 'Read the payment details', 'The lookup returns the mandate’s status and payment mode to the Go service.'),
        node('go', 'Validation', 'Go service', 'Validate the payment', 'Go checks that the mandate is active and the payment mode matches before sending the request to BSE Star MF.'),
        node('exchange', 'BSE Star MF', 'UPI AutoPay', 'Register AutoPay', 'BSE Star MF receives the validated order and linked mandate for recurring UPI payments.')
      ],
      'Statements': [
        node('screen', 'QR consent', 'Investor', 'Collect consent', 'The investor gives consent through a QR code. The service can then request a portfolio statement from MFCentral.'),
        node('exchange', 'MFCentral', 'Statement request', 'Track the request', 'MFCentral can take time to prepare a statement. The request reference lets a worker check back later.'),
        node('go', 'Polling workers', 'Background jobs', 'Check for completion', 'Go workers check pending references in parallel so one slow statement doesn’t hold up the others.'),
        node('file', 'Statement', 'API response', 'Return the statement', 'Once the provider marks the request ready, the service retrieves the completed statement for the investor.')
      ],
      'eSign': [
        node('file', 'Account change', 'Investor request', 'Identify the document', 'An account change, such as a new nominee, creates a document for the investor to sign.'),
        node('controls', 'Provider choice', 'Feature flags', 'Choose a signing provider', [
          'A feature flag can route this document to Signzy for signing.',
          'Digio is an alternative when the workflow calls for it or the first provider fails.'
        ]),
        [
          node('exchange', 'Signzy', 'eSign provider', 'Report the signing result', 'Signzy sends the document reference and signing status to the webhook.'),
          node('exchange', 'Digio', 'eSign provider', 'Report the signing result', 'Digio reports the signing result to the same webhook so the account service can handle either provider.')
        ],
        node('go', 'Webhook', 'Signature status', 'Update the account request', 'The service matches the callback to the document and updates the account change with its signing status.')
      ],
      'Face match': [
        node('file', 'Document', 'KYC upload', 'Record the new upload', 'Uploading a replacement identity document clears the old authorization and saves the new file reference in MongoDB.'),
        node('database', 'MongoDB', 'File reference', 'Locate the stored image', 'The service reads the stored S3 location so a later review can still find the file after an earlier link expires.'),
        node('cloud', 'Amazon S3', 'Temporary link', 'Create a temporary link', 'The service signs a short-lived S3 link and passes it to HyperVerge for this verification.'),
        node('exchange', 'HyperVerge', 'Face match', 'Compare the faces', 'HyperVerge uses the temporary link to retrieve the identity image for comparison.')
      ]
    },
    maq: {
      'Monitoring': [
        node('layers', 'ETL pipelines', 'Daily + hourly', 'Collect refresh times', 'Each pipeline reports when it last finished. The monitoring job groups the results for daily and hourly dashboards.'),
        node('database', '75+ datasets', 'Executive + Clarity', 'Check each dataset', 'The monitoring job brings together more than 75 datasets so Kusto can check freshness, row counts and schema.'),
        node('compute', 'Kusto queries', 'KQL', 'Flag issues separately', 'Kusto can flag a late refresh even if row counts and columns look right. The dashboard receives each result separately.'),
        node('chart', 'Dashboard', 'On-call review', 'Find recurring delays', 'The dashboard helps on-call engineers spot repeated delays and decide which pipeline schedules need attention.')
      ],
      'Alerts': [
        node('layers', 'ETL pipelines', 'Daily + hourly', 'Read the latest run', 'The reporting pipeline passes its last run time to a Python monitor that checks for delays.'),
        node('python', 'Python', 'Pipeline checks', 'Detect an overdue run', 'Python compares the last refresh with the expected schedule and raises an alert when a run is late.'),
        node('bell', 'Notifications', 'Slack, phone, email', 'Notify the on-call team', 'The alert names the affected pipeline and the issue so engineers know where to look.'),
        node('controls', 'Triage', 'On-call team', 'Investigate the delay', 'The engineer checks the affected dataset and traces recurring delays back to the pipeline schedule.')
      ]
    },
    esolei: {
      'Research dashboard': [
        node('layers', 'Lab data', '50+ sources', 'Bring lab records together', 'The Flask API combines records from more than 50 sources so researchers can look up a sample in one place.'),
        node('exchange', 'Flask API', 'REST integrations', 'Return matching records', 'Flask sends the matching datasets to the search interface with the sample identifiers intact.'),
        node('screen', 'Search', 'JavaScript', 'Select measurements', 'Researchers choose a sample and send its measurements to the chart for a side-by-side comparison.'),
        node('chart', 'Charts', 'Chart.js', 'See the trend', 'Chart.js plots the selected measurements so the research team can explain the trend in its results.')
      ]
    }
  };

  // Public examples illustrate the handoffs. They are not API schemas or production data.
  const payloads = {
    market: {
      Checkout: [
        ['request', 'Checkout request', { Cart: '2 × SKU-042', 'Delivery PIN': '110001' }],
        ['request', 'Forwarded request', { Cart: '2 × SKU-042', 'Delivery PIN': '110001', Session: 'Shopper session' }],
        ['database', 'Order write', { Order: 'ORD-1042', 'Line item': 'SKU-042 × 2', 'Payment status': 'Pending' }]
      ],
      Catalog: [
        ['request', 'Catalog request', { Resource: 'Shared product catalog', View: 'Storefront or 3D mall' }],
        [
          ['request', 'Snapshot lookup', { Key: 'catalog:snapshot', Purpose: 'Read cached products' }],
          ['request', 'Catalog API request', { Resource: 'Product catalog', Reason: 'Snapshot unavailable' }]
        ],
        ['database', 'Product records', { 'Product ID': 'SKU-042', Price: '₹199', Available: 'Yes' }]
      ]
    },
    botanists: {
      'Garden catalog': [
        ['request', 'Catalog request', { Garden: 'Therapeutic herbs', Resource: 'Plants' }],
        [
          ['request', 'Cache lookup', { Key: 'garden:herbs:plants', Operation: 'Read' }],
          ['database', 'Catalog query', { Garden: 'Therapeutic herbs', Rows: 'Plant records' }]
        ],
        ['cube', 'Plant data', { Plant: 'Tulsi', Model: 'tulsi.glb', Narration: 'tulsi.mp3' }]
      ],
      'Quiz progress': [
        ['request', 'Quiz submission', { Garden: 'Therapeutic herbs', Answers: '[B, A, C]' }],
        ['database', 'Attempt record', { Attempt: 'quiz-018', Garden: 'Therapeutic herbs', Score: '3 / 3' }],
        ['mail', 'Result summary', { Subject: 'Your garden quiz result', Garden: 'Therapeutic herbs', Score: '3 / 3' }]
      ]
    },
    farm: {
      'Growth forecast': [
        ['request', 'Growing conditions', { Crop: 'Lettuce', Temperature: '22 °C', Humidity: '65%' }],
        ['chart', 'Growth forecast', { Crop: 'Lettuce', Scenario: '22 °C / 65% RH', Output: 'Projected growth by day' }],
        ['chart', 'Scenario estimates', { Scenario: 'Lettuce setup A', Output: 'Estimated harvest', Horizon: '5 years' }]
      ],
      'Daily schedule': [
        ['request', 'Farm settings', { Crop: 'Lettuce', Setup: 'Indoor grow rack' }],
        ['request', 'Planning prompt', { Context: 'Indoor lettuce rack', Task: 'Suggest a daily care schedule' }],
        ['request', 'Suggested tasks', { Task: 'Check nutrient solution', Repeat: 'Daily', 'Export format': '.ics from Calendar' }]
      ]
    },
    studio: {
      'Member publishing': [
        ['request', 'Draft instructions', { 'Post type': 'Engineering lesson', Notes: 'Explain cache expiration', Audience: 'Backend developers' }],
        ['file', 'Draft and graphic brief', { Draft: 'How cache entries expire', Graphic: 'Cache hit and miss diagram' }],
        ['file', 'Approved post', { Text: 'How cache entries expire', Attachment: 'cache-diagram.png' }]
      ],
      'Member access': [
        ['exchange', 'Authorization request', { Action: 'Sign in with LinkedIn', Origin: 'Private Studio invitation' }],
        ['database', 'Member connection', { Member: 'Example member', 'LinkedIn permission': 'Stored securely' }],
        ['database', 'Member status', { Workspace: 'Example workspace', Access: 'Active' }]
      ],
      'My schedule': [
        ['file', 'Draft ready for review', { Draft: 'Engineering lesson', 'Publish time': 'Mon · 9 AM IST' }],
        ['database', 'Approval decision', { 'Draft version': '3', State: 'Approved' }],
        ['file', 'Approved post', { Version: '3', Text: 'Engineering lesson', Attachment: 'lesson.png' }]
      ]
    },
    pocketful: {
      Redemptions: [
        ['request', 'Lock request', { Job: 'Redemptions', Key: 'redemption:example-run' }],
        ['exchange', 'Lock acquired', { Run: 'example-run', 'Next check': 'Look for an existing delivery file' }],
        ['file', 'Early pay-in file', { File: 'early-pay-in.csv', 'Example row': 'Redemption R-104 · 40 units', Delivery: 'Email attachment' }]
      ],
      'Worker pool': [
        ['database', 'Security records', { Security: 'SEC-042', Status: 'Awaiting enrichment' }],
        ['request', 'Reference lookups', { Key: 'security:SEC-042', Lookup: 'Market reference data' }],
        ['database', 'Enriched records', { Security: 'SEC-042', Output: 'Reference fields', Write: 'Batch upsert' }]
      ],
      'UPI AutoPay': [
        ['request', 'Recurring order', { Order: 'SIP-018', Mandate: 'M-037' }],
        ['database', 'Mandate details', { Mandate: 'M-037', Status: 'Active', Mode: 'UPI AutoPay' }],
        ['request', 'AutoPay request', { Order: 'SIP-018', Mandate: 'M-037', Action: 'Register payment' }]
      ],
      Statements: [
        ['request', 'Statement request', { Consent: 'Confirmed', Resource: 'Consolidated portfolio statement' }],
        ['exchange', 'Request reference', { Request: 'statement-018', State: 'Pending' }],
        ['file', 'Completed statement', { Request: 'statement-018', Document: 'Portfolio statement', State: 'Ready' }]
      ],
      eSign: [
        ['request', 'Account change', { Change: 'Update nominee', Document: 'doc-021' }],
        ['file', 'Signature request', { Document: 'doc-021', Action: 'Request a signature' }],
        ['request', 'Webhook payload', { Document: 'doc-021', State: 'Signed' }]
      ],
      'Face match': [
        ['exchange', 'Document reference', { Document: 'doc-021', Reference: 'example/document-021' }],
        ['request', 'File lookup', { Object: 'example/document-021', Action: 'Generate temporary link' }],
        ['exchange', 'Temporary image URL', { Resource: 'Identity image', Link: 'Temporary signed URL' }]
      ]
    },
    maq: {
      Monitoring: [
        ['database', 'Pipeline outputs', { Dataset: 'Daily report', Cadence: 'Every day' }],
        ['request', 'Dataset checks', { Dataset: 'Daily report', Checks: 'Freshness, row count, schema' }],
        ['chart', 'Health results', { Freshness: '20 min late', Rows: 'Within range', Schema: 'Matches' }]
      ],
      Alerts: [
        ['database', 'Pipeline status', { Pipeline: 'Hourly reporting', 'Last run': '08:00 IST' }],
        ['bell', 'Alert payload', { Pipeline: 'Hourly reporting', Issue: 'Refresh overdue' }],
        ['mail', 'Incident notification', { Subject: 'Hourly refresh overdue', Recipient: 'On-call team' }]
      ]
    },
    esolei: {
      'Research dashboard': [
        ['database', 'Lab records', { Sample: 'sample-12', Source: 'Lab results A' }],
        ['request', 'Dataset response', { Dataset: 'Lab results A', Sample: 'sample-12' }],
        ['chart', 'Selected data', { Sample: 'sample-12', Values: '[12, 16, 19]', View: 'Measurement trend' }]
      ]
    }
  };

  const paths = {
    request:'M9 3H7a2 2 0 0 0-2 2v4a3 3 0 0 1-3 3 3 3 0 0 1 3 3v4a2 2 0 0 0 2 2h2m6-18h2a2 2 0 0 1 2 2v4a3 3 0 0 0 3 3 3 3 0 0 0-3 3v4a2 2 0 0 1-2 2h-2',
    cloud:'M7 19a5 5 0 0 1-1-9.9 6.5 6.5 0 0 1 12.6 1A4.5 4.5 0 0 1 18 19Z',
    database:'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
    screen:'M3 4h18v13H3zM12 17v4m-4 0h8M3 8h18',
    compute:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
    controls:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h2m4 0h12M8 4v4m9 2v4M5 16v4',
    chart:'M3 3v18h18M7 16v-5m5 5V7m5 9V4',
    cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
    mail:'M2 5h20v14H2zM2 5l10 8 10-8',
    file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 5h6',
    calendar:'M3 5h18v16H3zM7 3v5m10-5v5M3 10h18m-13 5h3',
    exchange:'M3 7h17l-4-4M21 17H4l4 4',
    layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
    bell:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zm6 3q2 3 4 0'
  };
  function icon(key) {
    if (!paths[key]) return '<img alt="" src="assets/marks/' + key + '.svg">';
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  }
  const stepDuration = 4400;
  // Build connectors from the actual button edges after fonts or layout change.
  function drawWires(graph, columns) {
    const svg = graph.querySelector('.wires');
    const frame = graph.getBoundingClientRect();
    if (!frame.width || !frame.height) return;
    const vertical = getComputedStyle(graph).flexDirection === 'column';
    function port(button, input) {
      const box = button.getBoundingClientRect();
      return vertical
        ? [box.left + box.width / 2 - frame.left, (input ? box.top : box.bottom) - frame.top]
        : [(input ? box.left : box.right) - frame.left, box.top + box.height / 2 - frame.top];
    }
    const wires = [];
    columns.slice(1).forEach((column, i) => {
      for (const from of columns[i]) for (const to of column) {
        const [x,y] = port(from, false);
        const [u,v] = port(to, true);
        const mid = vertical ? (v + y) / 2 : (x + u) / 2;
        const curve = vertical ? `C${x} ${mid} ${u} ${mid} ${u} ${v}` : `C${mid} ${y} ${mid} ${v} ${u} ${v}`;
        const d = `M${x} ${y} ${curve}`;
        const tip = vertical ? `M${u-4} ${v-7}l4 5 4-5` : `M${u-7} ${v-4}l5 4-5 4`;
        const target = column.indexOf(to);
        const [kind] = graph.closest('flow-diagram').payloadAt(i, target);
        const glyph = `<circle r="11"/><path transform="translate(-6.5 -6.5) scale(.542)" d="${paths[kind]}"/>`;
        const alternate = target > 0 || columns[i].indexOf(from) > 0;
        wires.push(`<g class="${alternate ? 'alternate' : ''}" data-stage="${i}" data-from="${columns[i].indexOf(from)}" data-to="${target}">
          <path d="${d}"/><path d="${tip}"/>
          <path class="wire-trail" d="${d}" pathLength="1"/>
          <g class="payload-marker">${glyph}</g>
        </g>`);
      }
    });
    svg.innerHTML = wires.join('');
    graph.closest('flow-diagram').highlightRoute();
  }

  class FlowDiagram extends HTMLElement {
    connectedCallback() {
      if (this.observer) return;
      const choices = flows[this.dataset.flow];
      const names = Object.keys(choices);
      const heading = this.dataset.concept ? 'Conceptual workflow' : 'System architecture';
      this.innerHTML = `
        <div class="flow-head">
          <h4>${heading}</h4>
          <div class="flow-choices" role="group" aria-label="Choose a workflow">
            ${names.map(n => names.length === 1 ? '' : `<button type="button">${n}</button>`).join('')}
          </div>
        </div>
        <div class="flow-body">
          <div class="flow-controls">
            <label hidden><input type="checkbox" checked> Compare paths</label>
            <button type="button" class="trace" aria-pressed="false">Play flow</button>
            <button type="button" class="step-back" aria-label="Previous step">←</button>
            <button type="button" class="step-next" aria-label="Next step">→</button>
          </div>
          <div class="flow-graph"></div>
          <div class="flow-inspector" aria-live="polite" aria-atomic="true">
            <div class="step-readout">
              <span class="step-index micro"></span>
              <strong></strong>
              <div class="step-copy"></div>
            </div>
            <div class="step-samples">
              <div class="payload-card">
                <div class="payload-heading">
                  <span class="payload-icon" aria-hidden="true"></span>
                  <b></b>
                  <small>Sample</small>
                </div>
                <dl class="payload-fields"></dl>
              </div>
            </div>
          </div>
        </div>`;
      this.graph = this.querySelector('.flow-graph');
      this.compare = this.querySelector('.flow-controls input');
      this.compare.onchange = () => {
        this.pause();
        this.select(this.route[this.index]);
      };
      this.sample = this.querySelector('.payload-card');
      this.secondSample = this.sample.cloneNode(true);
      this.sample.after(this.secondSample);
      this.play = this.querySelector('.trace');
      this.choices = [...this.querySelectorAll('.flow-choices button')];
      this.choices.forEach((button,i) => {
        button.onclick = () => this.build(names[i]);
      });
      this.querySelector('.step-back').onclick = () => this.step(-1);
      this.querySelector('.step-next').onclick = () => this.step(1);
      this.play.onclick = () => {
        if (this.playing) {
          this.pause();
          return;
        }
        if (this.index === this.columns.length - 1) this.select(this.route[0]);
        this.playing = true;
        this.classList.add('tracing');
        this.play.setAttribute('aria-pressed','true');
        this.play.textContent = 'Pause';
        this.runStep();
      };
      this.observer = new ResizeObserver(() => drawWires(this.graph, this.columns));
      this.visibility = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) this.pause();
      });
      this.visibility.observe(this);
      this.build(names[0]);
    }
    disconnectedCallback() {
      this.pause();
      this.observer.disconnect();
      this.visibility.disconnect();
      this.observer = null;
    }
    build(name) {
      this.pause();
      const stages = flows[this.dataset.flow][name];
      this.handoffs = payloads[this.dataset.flow][name];
      this.choices.forEach(button => button.setAttribute('aria-pressed',String(button.textContent === name)));
      this.observer.disconnect();
      this.graph.innerHTML = '<svg class="wires" aria-hidden="true" width="100%" height="100%"></svg>';
      this.graph.setAttribute('role','group');
      this.graph.setAttribute('aria-label','Select a component for details');
      this.columns = stages.map((step,index) => {
        const group = document.createElement('div');
        group.className = 'flow-stage';
        this.graph.append(group);
        return [step].flat().map(data => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'node';
          button.stepIndex = index;
          button.info = data;
          button.innerHTML = `<span class="node-icon">${icon(data.icon)}</span>
            <span><strong>${data.title}</strong><small>${data.note}</small></span>`;
          const choose = () => {
            this.pause();
            if (this.columns[index].length > 1) this.compare.checked = false;
            this.select(button);
          };
          button.onclick = choose;
          // Scrolling a diagram under a stationary mouse should not change its step.
          button.onpointermove = event => {
            if (!this.playing && this.compare.parentElement.hidden && event.pointerType === 'mouse' && button.getAttribute('aria-pressed') !== 'true') {
              this.select(button);
            }
          };
          group.append(button);
          this.observer.observe(button);
          return button;
        });
      });
      this.route = this.columns.map(column => column[0]);
      this.compare.checked = this.columns.some(column => column.length > 1);
      this.compare.parentElement.hidden = !this.compare.checked;
      this.observer.observe(this.graph);
      this.select(this.route[0]);
      drawWires(this.graph,this.columns);
    }
    select(button) {
      this.elapsed = 0;
      this.index = button.stepIndex;
      this.route[this.index] = button;
      const comparing = this.compare.checked;
      this.classList.toggle('comparing', comparing);
      for (const item of this.columns.flat()) {
        item.setAttribute('aria-pressed',String(item === button || (comparing && item.stepIndex === this.index)));
        item.classList.toggle('visited', item.stepIndex < this.index && (comparing || this.route[item.stepIndex] === item));
      }
      this.highlightRoute();
      this.querySelector('.step-index').textContent = `Step ${this.index + 1} of ${this.columns.length}`;
      const current = comparing ? this.columns[this.index] : [button];
      this.querySelector('.step-readout strong').textContent = button.info.action;
      // A fork explains each choice. Following one path shows only its explanation.
      const next = this.columns[this.index + 1];
      const lines = current.flatMap(({info}) => {
        if (!Array.isArray(info.description) || comparing) return info.description;
        return info.description[next.indexOf(this.route[this.index + 1])];
      });
      this.querySelector('.step-copy').replaceChildren(...lines.map(line => {
        const paragraph = document.createElement('p');
        paragraph.textContent = line;
        return paragraph;
      }));
      const handoff = Math.min(this.index, this.columns.length - 2);
      const targets = this.columns[handoff + 1];
      // Only show two cards when the alternative paths actually carry different samples.
      const paired = comparing && Array.isArray(this.handoffs[handoff][0]);
      this.secondSample.hidden = !paired;
      this.showSample(this.sample, handoff, paired ? 0 : targets.indexOf(this.route[handoff + 1]));
      if (paired) this.showSample(this.secondSample, handoff, 1);
      if (!this.playing) this.play.textContent = this.index === this.columns.length - 1 ? 'Replay' : 'Play flow';
    }
    showSample(payload, handoff, target) {
      const [kind, label, fields] = this.payloadAt(handoff, target);
      payload.dataset.kind = kind;
      payload.querySelector('.payload-icon').innerHTML = icon(kind);
      payload.querySelector('b').textContent = label;
      payload.querySelector('.payload-fields').replaceChildren(...Object.entries(fields).map(([field, value]) => {
        const row = document.createElement('div');
        const key = document.createElement('dt');
        const sample = document.createElement('dd');
        key.textContent = field;
        sample.textContent = value;
        row.append(key, sample);
        return row;
      }));
    }
    payloadAt(stage, target) {
      const payload = this.handoffs[stage];
      return Array.isArray(payload[0]) ? payload[target] : payload;
    }
    highlightRoute() {
      this.transfers = [];
      for (const wire of this.graph.querySelectorAll('g[data-stage]')) {
        const i = Number(wire.dataset.stage);
        const onRoute = this.compare.checked || (this.columns[i][wire.dataset.from] === this.route[i]
          && this.columns[i+1][wire.dataset.to] === this.route[i+1]);
        wire.classList.toggle('next-wire', onRoute && i === this.index);
        wire.classList.toggle('passed', onRoute && i < this.index);
        if (onRoute && i === this.index) {
          const path = wire.firstElementChild;
          this.transfers.push({
            path, length: path.getTotalLength(), marker: wire.querySelector('.payload-marker'),
            trail: wire.querySelector('.wire-trail')
          });
        }
      }
      this.positionMarkers();
    }
    positionMarkers() {
      const moving = document.documentElement.classList.contains('moving') && (this.playing || this.elapsed);
      const progress = moving ? Math.min(1, this.elapsed / (stepDuration * .92)) : .5;
      for (const {path, length, marker, trail} of this.transfers) {
        if (!length) continue;
        // Leave room for the glyph at each port, particularly where paths converge.
        const inset = Math.min(.35, Math.max(13 / length, this.transfers.length > 1 ? .18 : 0));
        const fraction = inset + (1 - 2 * inset) * progress;
        const point = path.getPointAtLength(length * fraction);
        marker.setAttribute('transform', `translate(${point.x} ${point.y})`);
        trail.style.strokeDashoffset = .3 - fraction;
      }
    }
    runStep() {
      const start = performance.now() - this.elapsed;
      const advance = () => {
        this.select(this.route[this.index + 1]);
        if (this.index === this.columns.length - 1) this.pause();
        else this.runStep();
      };
      if (!document.documentElement.classList.contains('moving')) {
        this.timeout = setTimeout(advance, stepDuration);
        return;
      }
      const tick = () => {
        this.elapsed = performance.now() - start;
        if (this.elapsed >= stepDuration) return advance();
        this.positionMarkers();
        this.frame = requestAnimationFrame(tick);
      };
      tick();
    }
    step(offset) {
      this.pause();
      this.select(this.route[(this.index + offset + this.route.length) % this.route.length]);
    }
    pause() {
      this.classList.remove('tracing');
      cancelAnimationFrame(this.frame);
      clearTimeout(this.timeout);
      this.playing = false;
      this.play.textContent = this.elapsed ? 'Resume' : this.columns && this.index === this.columns.length - 1 ? 'Replay' : 'Play flow';
      this.play.setAttribute('aria-pressed','false');
    }
  }
  customElements.define('flow-diagram',FlowDiagram);

})();
