# Portfolio contact form

The contact buttons open the same form. On Cloudflare Pages, the browser sends a same-origin JSON request to `POST /api/contact`. The [Pages Function](functions/api/contact.js) calls Resend with a server-side key.

| Setting | Value |
| --- | --- |
| Resend sender | Aditya Kumar <contact@adityakr1108.tech> |
| Resend delivery target | contact@adityakr1108.tech |
| Private destination | aditya.kr.agrawal1108@gmail.com through Cloudflare Email Routing |
| Reply-To | The visitor’s email address |
| Secret | `RESEND_API_KEY` |

## Enable live delivery

1. Check [Resend Domains](https://resend.com/domains) for **adityakr1108.tech**. If needed, add the DNS records Resend displays for the sending domain and wait for verification. A verified subdomain only covers addresses under that subdomain.
2. Create a [Resend API key](https://resend.com/api-keys) with sending permission for that domain. Keep it out of HTML, browser JavaScript, Git and screenshots.
3. In Cloudflare Email Routing, create or confirm a custom address for contact@adityakr1108.tech and route it to aditya.kr.agrawal1108@gmail.com. The private address stays in Cloudflare's routing rule and never appears in the portfolio.
4. For Cloudflare Pages, select the portfolio folder as the project root. Use portfolio if the repository includes its parent directory. Set the build command to npm run build and the output directory to dist. The root also contains the functions directory.
5. In the Pages project, open Settings → Variables and Secrets. Add RESEND_API_KEY as an encrypted production secret. Set a preview secret separately only if preview deployments should send real mail.
6. Deploy through Pages Git integration or run npx wrangler pages deploy dist from the portfolio root after building. A static drag-and-drop upload omits the Functions handler.
7. To verify delivery, submit one test message through the hosted form. Check Gmail after Cloudflare forwards the message and confirm that Reply addresses the visitor. A success message means Resend accepted the request. Check the Resend dashboard at https://resend.com/emails for delivery status.

## Local preview and tests

Use a recent Node.js LTS release. Run these commands from the portfolio directory.

```sh
npm test
npm run dev
```

Open [the local preview](http://127.0.0.1:8788/). The test suite uses simulated Resend responses. Without a key, the local API returns 503 for valid submissions, retains the draft in the form and offers a direct email link. A local key in `.dev.vars` enables real delivery. Use `.dev.vars.example` as a template and restart the preview after changing it.

Opening `index.html` directly still works offline. In this mode the form offers to open a draft in the visitor’s mail app.

## Abuse controls

The endpoint accepts a fixed recipient, validates request origin, input and size, and includes a hidden spam field. It sends plain text, caps bursts per IP within one running function instance and uses Resend idempotency keys when a visitor retries. For coordinated traffic, add a Cloudflare rate limiting rule on POST requests to `/api/contact`. The in-memory guard is local to each running instance.

See [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/get-started/), [Cloudflare secrets](https://developers.cloudflare.com/pages/functions/bindings/#secrets), [verified sending domains](https://resend.com/docs/dashboard/domains/introduction) and [Resend email requests](https://resend.com/docs/api-reference/emails/send-email).
