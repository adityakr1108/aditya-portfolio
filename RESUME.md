# Update the portfolio CV from Overleaf Free

When the CV is ready for recruiters, compile it in Overleaf and click **Download PDF** in Chrome on this Windows PC. The helper publishes the newest matching PDF to Cloudflare KV. Editing or recompiling alone leaves the live CV unchanged. The helper never needs access to the LaTeX source, an Overleaf sharing link or browser cookies.

## One-time setup

1. In the portfolio folder, run `npm run resume:setup`. This uses the existing Chrome download `%USERPROFILE%\Downloads\Aditya_Kumar_cv (1).pdf` to identify the project. It ignores existing PDFs. If the reference was removed, download another copy and use the command below with its actual path.

   ~~~powershell
   npm run resume:setup -- -Reference "$env:USERPROFILE\Downloads\Aditya_Kumar_cv (2).pdf"
   ~~~

   The helper generates a random upload key, encrypts it for your Windows account and saves it with the project settings in `%LOCALAPPDATA%\AdityaResume`. Keep this folder private. Setup prints only the verification hash. Repeating setup reuses the key and resets the download cutoff.

2. The existing `portfolio-resume` namespace is bound as `RESUME_KV` under `[[env.production.kv_namespaces]]` in [wrangler.toml](wrangler.toml). If replacing the namespace, update its ID there and deploy. Preview deployments have no access to this production namespace.
3. In **Workers & Pages → aditya-portfolio → Settings**, choose **Production**. Configure the encrypted secret before deploying. See [Pages bindings and secrets](https://developers.cloudflare.com/pages/functions/bindings/).

   | Where | Name | Value |
   | --- | --- | --- |
   | Variables and Secrets → Add → Secret / Encrypt | `RESUME_TOKEN_SHA256` | Only the 64 hexadecimal characters printed by setup |

   Keep the existing Resend configuration. Leave production credentials out of preview environments.

4. Push the portfolio changes to the GitHub branch connected to Pages (`main`). Include the root `functions/resume/[[path]].js` in Git. Keep the build command `npm run build` and output folder `dist`. Wait for a successful deployment. No additional DNS records, redirect rules or standalone Worker are needed.
5. Run `npm run resume:start`. Choose **y** to start the hidden watcher at Windows sign-in or **n** to run it for this session. To see activity in the terminal instead, use `npm run resume:watch` on its own.
6. Download a fresh CV from the pinned project. After about 10 seconds run `npm run resume:status`. Look for **Published**. Open [the PDF](https://adityakr1108.tech/resume) and [the download](https://adityakr1108.tech/resume/download). [KV changes can take a minute or longer to propagate](https://developers.cloudflare.com/kv/concepts/how-kv-works/).

## Daily use and privacy

- Download only versions you intend to publish. The watcher checks every five seconds, including when restarted. It can pick up newer downloads saved while it was stopped. Run setup again before restarting to skip those files.
- The default naming pattern is `Aditya_Kumar_cv.pdf` or a numbered copy such as `Aditya_Kumar_cv (3).pdf`. Save to the same folder using Chrome on Windows. The download must include the original Overleaf URL in its Windows file metadata and match the pinned project. Missing metadata, other projects, renamed files and temporary downloads are ignored. If Overleaf changes its download URL format, the helper may need updating.
- The PDF is public. Check its content and document metadata before downloading. The helper transmits only the PDF with a bearer key over HTTPS. It skips identical files and rejects files above 5 MiB. Both public routes use the bundled `assets/aditya-kumar-cv.pdf` if the KV entry is missing or unavailable. That original file remains publicly accessible.
- To stop publishing and remove the login shortcut, run `npm run resume:stop`. Allow a pending upload to finish. To revoke access immediately, replace the server verification hash and redeploy. For key rotation, stop the watcher, run `npm run resume:setup -- -Rotate`, update the Cloudflare secret, redeploy and restart.

## Troubleshooting

Check `npm run resume:status` or `%LOCALAPPDATA%\AdityaResume\status.log`. If no upload appears, confirm the watcher is running and Chrome saved the correct file to the monitored folder. If an upload fails, the watcher retries after 60 seconds.

| Result | Check |
| --- | --- |
| HTTP 0 | Network, file access, size or unexpected server response |
| 401 | The deployed verification hash must match the Windows installation |
| 404 or 405 | Confirm the Pages deployment includes the résumé function |
| 400, 411, 413 or 415 | Download a complete PDF no larger than 5 MiB |
| 503 | Check production KV binding, secret, deployment and KV quota |

For local runs, `npm run dev` uses Wrangler's local KV. Static previews show the bundled PDF. The installed watcher always targets the production domain. The offline test in `tests/resume-watcher.ps1` simulates the upload without sending any requests.
