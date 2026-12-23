# Aditya Kumar · Interactive Portfolio

Personal portfolio for Aditya Kumar, a backend developer working with Go services, payment systems, data pipelines and interactive web experiences.

The site includes animated project case studies, interactive architecture diagrams, an experience timeline, certificates, full-color company marks and a Cloudflare Pages contact form powered by Resend.

## Highlights

- Interactive case studies for The Market Walk, Little Botanists and AeroFarm
- Animated architecture diagrams with hover, keyboard and playback controls
- Pocketful workflows for payments, statements, worker pools, eSign fallback and identity checks
- Scroll-driven engineering expertise cards
- iGEM Gold Medal, Azure, NPTEL and C++ certificate gallery
- Responsive layout with reduced-motion support
- Server-side contact form using Cloudflare Pages Functions

## Run locally

Requirements include Node.js 18 or newer.

~~~powershell
npm install
npm run build
npm run dev
~~~

Open http://127.0.0.1:8788/.

Opening index.html directly also works for the static portfolio preview. The contact form opens an email draft in that mode.

## Cloudflare Pages

Use these settings when connecting the repository to Cloudflare Pages through GitHub.

| Setting | Value |
| --- | --- |
| Production branch | main |
| Framework preset | None |
| Build command | npm run build |
| Build output directory | dist |
| Root directory | / |

Add RESEND_API_KEY as an encrypted Cloudflare Pages secret. Keep the key out of GitHub and browser code.

The contact function sends to contact@adityakr1108.tech. Configure Cloudflare Email Routing to forward that address to your private inbox.

More contact setup details are available in [CONTACT.md](CONTACT.md).

## Project structure

~~~text
index.html             Portfolio markup
styles.css             Base visual system
showcase.css           Projects, timeline and certificate styles
showcase.js            Progressive enhancement and viewers
architecture.js        Interactive architecture diagrams
contact.js             Contact form behavior
contact.css            Contact form styles
functions/api/contact.js
                       Cloudflare Pages contact endpoint
build.mjs              Copies public files into dist/
~~~

## Testing

~~~powershell
npm test
~~~

The tests cover validation, cross-site request blocking, delivery failures, idempotency and burst protection.

## License

Portfolio content and personal assets belong to Aditya Kumar. Third-party marks and libraries remain under their respective licenses.
