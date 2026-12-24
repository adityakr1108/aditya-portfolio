# Aditya Kumar · Interactive Portfolio

Personal portfolio for Aditya Kumar, a backend developer working with Go services, payment systems, data pipelines and interactive web experiences.

The site includes animated project case studies, interactive architecture diagrams, an experience timeline, certificates, full-color company marks and a Cloudflare Pages contact form powered by Resend.

## Highlights

- Interactive case studies for The Market Walk, Little Botanists, AeroFarm and [Studio](https://adityakr1108.tech/#project-studio), an invite-only LinkedIn writing and publishing workspace
- Animated architecture diagrams with hover, keyboard and playback controls
- Pocketful workflows for payments, statements, worker pools, eSign fallback and identity checks
- Scroll-driven engineering expertise cards
- iGEM Gold Medal, Azure, NPTEL and C++ certificate gallery
- Responsive layout with reduced-motion support
- Server-side contact form using Cloudflare Pages Functions
- [Résumé publishing from Overleaf Free](RESUME.md) with a Windows download watcher and Cloudflare KV

## Run locally

Requirements include Node.js 18 or newer.

~~~powershell
npm install
npm run build
npm run dev
~~~

Open http://127.0.0.1:8788/.

Opening index.html directly also works for the static portfolio preview. The contact form opens an email draft in that mode.

### Pipeline screenshots

The public build includes five approved screenshots in `assets/pipelines/`. Select **Data Pipelines** under Engineering Expertise and open any of the four cards to browse all five images. The MAQ Software experience section opens the same gallery.

To preview a separate private set, keep `hourly.jpg`, `dependencies.jpg`, `daily.jpg`, `flows.jpg` and `feeder.jpg` in the ignored `local-pipelines/` directory. On Windows, run the following from the project root.

~~~powershell
node build.mjs --local-pipelines
py -m http.server 8789 --bind 127.0.0.1 --directory .preview
~~~

Open http://127.0.0.1:8789/#expertise and select Data Pipelines. Keep `.preview/` private. Deploy only the standard `dist/` output.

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

The production `RESUME_KV` binding is defined in [wrangler.toml](wrangler.toml). Keep `RESUME_TOKEN_SHA256` encrypted in Pages. See [RESUME.md](RESUME.md) for setup. The header opens `/resume` and the menu and About buttons download `/resume/download`. Both routes fall back to the bundled PDF.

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

The tests cover contact validation and delivery, résumé publishing, access checks, fallback and PDF responses. On Windows, also run `powershell.exe -NoProfile -File tests/resume-watcher.ps1` for the offline download watcher tests.

## License

Portfolio content and personal assets belong to Aditya Kumar. Third-party marks and libraries remain under their respective licenses.
