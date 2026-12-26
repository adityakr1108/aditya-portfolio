// Each column is one step. A nested array offers alternate components at that step.
(() => {
  const node = (icon, title, note, description) => ({ icon, title, note, description });
  const storefronts = [
    node('react', 'Storefront', 'React', 'Shoppers can browse the catalog and add products to their cart from a conventional product grid.'),
    node('threedotjs', '3D mall', 'Three.js', 'The walkable mall uses the same product IDs, account and basket as the storefront. Switching views keeps the cart intact.')
  ];
  const garden = node('threedotjs', 'Garden trail', 'React + Three.js', 'A guest can choose any of four trails. Each trail has ten narrated stops and an illustrated plant gallery.');
  const quiz = node('react', 'Quiz', 'React', 'A signed-in learner completes a quiz for one garden. Keeping results separate lets them return to the same trail later.');
  const reports = node('layers', 'ETL pipelines', 'Daily + hourly', 'The executive report refreshes daily. Other dashboards update hourly, so I checked delays against the schedule for each dataset.');
  const flows = {
    market: {
      'Checkout': [
        storefronts,
        node('cloud', 'Pages Function', 'Cloudflare', 'I forward requests through the storefront domain so the browser can keep session cookies on the same origin.'),
        node('go', 'Go API', 'Render', 'Checkout checks the latest prices and available stock. The longest matching PIN-code prefix sets the delivery fee and estimate.'),
        node('postgresql', 'PostgreSQL', 'Supabase', 'Both storefronts write to the same order records. The staff dashboard uses those records to manage orders and payment status.')
      ],
      'Catalog': [
        storefronts,
        node('cloud', 'Edge cache', 'Cloudflare', 'The edge can serve a recent catalog for up to 60 seconds. When it expires, the Pages Function checks for a newer revision.'),
        [node('redis', 'Snapshot', 'Redis', 'I keep the last successful snapshot available for browsing while the origin refreshes or the API is unavailable.'),
         node('go', 'Live catalog', 'Go fallback', 'If the snapshot is missing or Redis is unavailable, the function requests the live catalog from the Go API.')],
        node('screen', 'Product view', 'Shared catalog', 'The product grid and 3D shelves use the same catalog. The order API checks price and inventory again at checkout.')
      ]
    },
    botanists: {
      'Garden catalog': [
        garden,
        node('fastapi', 'FastAPI', 'Public catalog', 'A public endpoint serves the plant catalog so a visitor can explore without creating an account.'),
        [node('redis', 'Redis', 'Cache hit', 'Popular catalog reads come from Redis, saving a database round trip on repeat visits.'),
         node('postgresql', 'PostgreSQL', 'Fallback', 'FastAPI can read directly from PostgreSQL when cached data is unavailable. A cache outage does not close the gardens.')],
        node('cube', 'Plant stop', 'Models + audio', 'The trail combines the plant description with its 3D model and narration. Media assets can load from Supabase Storage.')
      ],
      'Quiz progress': [
        quiz,
        node('fastapi', 'FastAPI', 'Account + attempt', 'The API associates an attempt with the signed-in learner and the garden they explored.'),
        node('postgresql', 'PostgreSQL', 'Saved progress', 'The database stores quiz attempts alongside the account so progress survives a new session.'),
        node('mail', 'Results', 'Resend', 'The app can send quiz results by email, giving learners a record of the garden they completed.')
      ]
    },
    farm: {
      'Growth forecast': [
        node('controls', 'Conditions', '10+ inputs', 'Choose a crop and vary inputs such as temperature, humidity, pH, carbon dioxide and nutrient levels.'),
        node('compute', 'Simulation', '10 crop types', 'The growth model uses the chosen crop and environmental settings to estimate growth. The results are estimates for comparing scenarios.'),
        node('chart', 'Comparison', 'Recharts', 'Side-by-side charts make it easier to see how a change in the setup affects the projected performance of different crops.'),
        node('calendar', 'ROI planner', 'Five years', 'The planner estimates break-even timing and projects profit over five years so growers can compare plans before buying equipment.')
      ],
      'Daily schedule': [
        node('react', 'Farm plan', 'React', 'The grower chooses a setup and requests a daily task schedule for the farm.'),
        node('cloud', 'Edge Function', 'Supabase', 'I connected the planning interface to the model through a Supabase Edge Function.'),
        node('compute', 'Gemini', 'Task suggestions', 'The model suggests daily tasks and growing tips for the selected setup. These are suggestions for the grower to review.'),
        node('calendar', 'Calendar', 'ICS export', 'The generated task list can be exported as an ICS file so the grower can use it in a calendar app.')
      ]
    },
    studio: {
      'Member publishing': [
        node('calendar', 'Calendar', 'Private drafts', 'A member chooses a date, a post type and an audience. The date helps them plan. Only the writer can start publication.'),
        node('compute', 'AI writer', 'Workers AI', 'The writer can start with their own text or ask GPT-OSS 120B to draft a post from their notes and perspective.'),
        node('screen', 'Preview', 'Canvas', 'I render the cover or diagram in the browser. The review screen shows the text and graphic together before the writer selects Publish now.'),
        node('exchange', 'LinkedIn API', 'Publish now', 'The Worker checks the session and draft version in D1. It sends the reviewed text and optional graphic to the signed-in member’s profile.')
      ],
      'Member access': [
        node('mail', 'Invitation', 'Single use', 'I create a private link that expires after 24 hours. The first new account to complete sign-in uses the invitation.'),
        node('exchange', 'LinkedIn', 'OAuth 2.0', 'LinkedIn confirms the member’s identity and grants publishing permission. Studio keeps the access token in an encrypted session.'),
        node('database', 'Cloudflare D1', 'Per member', 'The Worker uses the signed-in identity to scope reads and writes. Two members can save different drafts on the same date.'),
        node('controls', 'Access control', 'Owner only', 'I can revoke access across all sessions and restore it later. Removing a workspace deletes its drafts and leaves existing LinkedIn posts intact.')
      ],
      'My schedule': [
        node('calendar', 'Draft job', 'GitHub Actions', 'My own workflow prepares an engineering lesson on Mondays and a technology news post on Thursdays. I can also plan other dates in Studio.'),
        node('mail', 'Email review', 'Resend', 'I receive a private review link and can edit, regenerate, reject or approve the draft.'),
        node('database', 'Approval', 'Cloudflare D1', 'An edit clears the earlier approval. The publishing job can claim only the approved version for the scheduled date.'),
        node('exchange', 'Publication', '9 AM IST', 'The scheduled job sends the approved post to my LinkedIn profile. If I have not approved it by the deadline, the job skips it.')
      ]
    },
    pocketful: {
      'Redemptions': [
        node('calendar', 'Scheduled job', 'Go', 'Two runs can overlap when a job is retried. I also added a negative-balance check before processing redemptions.'),
        node('redis', 'Redis lock', 'Concurrency', 'A lock prevents competing jobs from generating the same redemption file at the same time.'),
        node('go', 'Generate file', 'Duplicate check + export', 'The Go job checks the database for an existing file, then generates the export if it is still needed. This covers retries that start after the previous run releases the lock.'),
        node('mail', 'File delivery', 'Scheduled email', 'The job generates the early pay-in file and schedules its delivery. The lock and database check protect different parts of that process.')
      ],
      'Worker pool': [
        node('layers', 'Securities', 'Reference data', 'A background job enriches securities reference records. I added retries for missed jobs.'),
        node('go', 'Go workers', 'Pool of 50', 'A bounded worker pool limits concurrent work while the job processes many records.'),
        node('redis', 'Redis', 'Parallel reads', 'Workers fetch the reference values concurrently so independent lookups can run in parallel.'),
        node('postgresql', 'PostgreSQL', 'Bulk upserts', 'Batched upserts insert new records and update existing ones without a separate write for every record.')
      ],
      'UPI AutoPay': [
        node('calendar', 'Recurring order', 'Up to 600 payments', 'I expanded support from 60 to 600 installments for recurring mutual fund investments.'),
        node('postgresql', 'Mandate lookup', 'PostgreSQL', 'I moved recurring-order mandate lookups to PostgreSQL so the order service can retrieve the linked mandate.'),
        node('go', 'Validation', 'Go service', 'The payment flow validates the mandate status and chosen payment mode before proceeding.'),
        node('exchange', 'BSE Star MF', 'UPI AutoPay', 'I integrated mandate linking and UPI AutoPay for mutual fund orders and added latency tracking for BSE API calls.')
      ],
      'Statements': [
        node('screen', 'QR consent', 'Investor', 'The investor gives consent through a QR-based flow before the service retrieves portfolio statements.'),
        node('exchange', 'MFCentral', 'Statement request', 'The integration requests the statement after consent. Completion can take longer than the original web request.'),
        node('go', 'Polling workers', 'Background jobs', 'I parallelized the polling workers so independent requests can progress while the provider prepares each statement.'),
        node('file', 'Statement', 'API response', 'The service retrieves the completed statement. I documented the API in Swagger for teams integrating the flow.')
      ],
      'eSign': [
        node('file', 'Account change', 'Investor request', 'Changes to bank details, nominees, contact details or trading segments can require a fresh signature. I also added signing for account freezes and closures.'),
        node('controls', 'Provider choice', 'Feature flags', 'I made provider selection configurable so we could roll out a second signing service to individual account workflows.'),
        [
          node('exchange', 'Signzy', 'eSign provider', 'Signzy prepares the signature request. If a provider fails, the service can hand the request to the alternative provider.'),
          node('exchange', 'Digio', 'eSign provider', 'I kept Digio available alongside Signzy for fallback. I also fixed a case where partner requests reused a document ID.')
        ],
        node('go', 'Webhook', 'Signature status', 'The signing provider reports the outcome through a webhook. I connected that callback to the account change service so it can update the request.')
      ],
      'Face match': [
        node('file', 'Document', 'KYC upload', 'A new identity document needs a fresh verification request. I updated the upload flow to clear stale authorization data.'),
        node('database', 'MongoDB', 'File reference', 'Storing an expiring URL can leave a later review with a broken link. I kept the document location available for future checks.'),
        node('cloud', 'Amazon S3', 'Temporary link', 'I generate a presigned URL when the service needs the image, so a later request can get a fresh link.'),
        node('exchange', 'HyperVerge', 'Face match', 'The service passes the temporary image link to HyperVerge for the face comparison.')
      ]
    },
    maq: {
      'Monitoring': [
        reports,
        node('database', '75+ datasets', 'Executive + Clarity', 'I brought the health checks for active reporting datasets together so on-call engineers could compare issues across reports.'),
        node('compute', 'Kusto queries', 'KQL', 'The checks compare freshness, record counts and schema. A report can be current and still have the wrong number of rows.'),
        node('chart', 'Dashboard', 'On-call review', 'A shared view helps engineers locate recurring delays. I adjusted pipeline schedules to improve report timeliness.')
      ],
      'Alerts': [
        reports,
        node('python', 'Python', 'Pipeline checks', 'I built a tool that monitors pipeline data and alerts the on-call team when a problem needs attention.'),
        node('bell', 'Notifications', 'Slack, phone, email', 'I connected alerts to the channels engineers already use so they could respond promptly.'),
        node('controls', 'Triage', 'On-call team', 'Engineers can review the affected data and trace repeated delays to the underlying pipeline schedule.')
      ]
    },
    esolei: {
      'Research dashboard': [
        node('layers', 'Lab data', '50+ sources', 'The team needed to compare results from multiple sources that previously required manual spreadsheet lookups.'),
        node('exchange', 'Flask API', 'REST integrations', 'I used Flask to bring the data into one application so researchers could work from a shared interface.'),
        node('screen', 'Search', 'JavaScript', 'The interface lets researchers find and combine datasets using a mobile-friendly layout built with Tailwind CSS.'),
        node('chart', 'Charts', 'Chart.js', 'I built dashboards for the team to present its results at iGEM Paris 2024, where the team won a gold medal.')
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
  const stepDuration = 3200;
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
          <div class="payload-readout" aria-live="polite" aria-atomic="true">
            <div class="payload-route">
              <span class="payload-end"><small>From</small><strong class="payload-from"></strong></span>
              <span class="payload-direction" aria-hidden="true">→</span>
              <span class="payload-end"><small>To</small><strong class="payload-to"></strong></span>
            </div>
            <div class="payload-card">
              <div class="payload-heading">
                <span class="payload-icon" aria-hidden="true"></span>
                <b></b>
                <small>Sample</small>
              </div>
              <dl class="payload-fields"></dl>
            </div>
          </div>
          <div class="flow-inspector">
            <div class="step-readout" aria-live="polite" aria-atomic="true">
              <span class="step-index micro"></span>
              <div>
                <strong></strong><p></p>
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
      this.sample = this.querySelector('.payload-readout');
      this.secondSample = this.sample.cloneNode(true);
      this.sample.after(this.secondSample);
      this.play = this.querySelector('.trace');
      this.choices = [...this.querySelectorAll('.flow-choices button')];
      this.choices.forEach((button,i) => {
        button.onclick = () => this.build(choices[names[i]], i);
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
      this.build(choices[names[0]],0);
    }
    disconnectedCallback() {
      this.pause();
      this.observer.disconnect();
      this.visibility.disconnect();
      this.observer = null;
    }
    build(stages, current) {
      this.pause();
      this.handoffs = Object.values(payloads[this.dataset.flow])[current];
      this.choices.forEach((button,i) => button.setAttribute('aria-pressed',String(i === current)));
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
      this.querySelector('.step-index').textContent = '0' + (this.index+1) + ' / 0' + this.columns.length;
      const current = comparing ? this.columns[this.index] : [button];
      this.querySelector('.step-readout strong').textContent = current.map(item => item.info.title).join(' or ');
      this.querySelector('.step-readout > div > p').textContent = current.map(item => item.info.description).join(' ');
      const handoff = Math.min(this.index, this.columns.length - 2);
      const sources = this.columns[handoff];
      const targets = this.columns[handoff + 1];
      // Only show two cards when the alternative paths actually carry different samples.
      const paired = comparing && Array.isArray(this.handoffs[handoff][0]);
      this.secondSample.hidden = !paired;
      if (paired) {
        this.showSample(this.sample, handoff, sources, [targets[0]]);
        this.showSample(this.secondSample, handoff, sources, [targets[1]]);
      } else {
        this.showSample(this.sample, handoff, comparing ? sources : [this.route[handoff]],
          comparing ? targets : [this.route[handoff + 1]]);
      }
      if (!this.playing) this.play.textContent = this.index === this.columns.length - 1 ? 'Replay' : 'Play flow';
    }
    showSample(payload, handoff, sources, targets) {
      const [kind, label, fields] = this.payloadAt(handoff, this.columns[handoff + 1].indexOf(targets[0]));
      payload.dataset.kind = kind;
      payload.querySelector('.payload-from').textContent = sources.map(node => node.info.title).join(' or ');
      payload.querySelector('.payload-to').textContent = targets.map(node => node.info.title).join(' or ');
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
