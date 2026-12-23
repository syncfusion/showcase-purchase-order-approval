# Purchase Order Approval with Angular and Syncfusion PDF Viewer

Review a fictional purchase order against a supplier quote and budget. Enter the buyer and manager details, preview two distinct signatures from image URLs, then download the completed PDF. The demo runs in one browser session without a backend.

## Run locally

Use Node.js 24 and npm 11. The lockfile pins Angular 22 and Syncfusion 35.1.37.

```sh
npm ci
npm start
```

Open [the local app](http://localhost:4200/) or [the prefixed route](http://localhost:4200/custom-signature/angular/). For live reload use `npm run dev`.

### License configuration

The repository contains no Syncfusion license. Without a valid license the components may display a trial notice and exported PDFs may contain a watermark. To use your own license, copy `.env.example` to `.env`, set `SYNCFUSION_LICENSE_KEY` locally and restart the build. A nonempty project setting takes precedence over the shell variable.

Never commit real keys, private documents, signatures, credentials, local configuration or build output. The build creates a temporary ignored `src/license.ts` file and removes it on normal exit. If interrupted, remove any leftover generated file before rebuilding. Browser code and compiled bundles are readable by anyone who can access the site. Only use a license intended for client-side registration. Do not upload licensed builds or caches to a public source repository.

## Try the approval workflow

1. Start with the blank Draft. Enter a buyer name and a date in **MM/DD/YYYY** format. Choose a calendar date with the calendar button or **Alt+Down**.
2. Select the empty buyer signature field. Choose **Use sample URL** to load a blue sample automatically. Review the preview and select **Save**.
3. Enter the manager details and repeat for the manager. The sample URL loads a separate teal signature. Either signer can go first.
4. Choose **Approve** or **Request changes**. Include review notes when requesting changes.
5. Use **Download** in the viewer toolbar to keep the completed PDF. Reloading resets the demo. To try the standard Syncfusion signature dialog, clear **Enable Custom Signature** before selecting an empty field.

For an external image, enter a trusted public HTTP(S) URL and select **Fetch Signature**. Prefer HTTPS. The path must end in PNG, JPG, JPEG, GIF, BMP or WebP. The image host must allow anonymous cross-origin reads. Do not enter credentials or private access tokens. The browser contacts that host directly. Signatures are illustrative images and do not verify signer identity.

## Source guide

- `src/app.ts` and `src/app.html` configure the standalone PDF Viewer, toolbar services, CheckBox, Dialog, TextBox, Button, Calendar, Message and Spinner. Date controls use the viewer's underlying PDF fields so selected dates export with the form.
- `src/signing.ts` validates image URLs and scales images to a 300 x 200 canvas. Saving converts the preview to a PNG data URL and updates the selected field.
- `src/review.ts` uses Syncfusion Card and Badge styles, Message and Button for the order review. Semantic HTML provides the page structure, field labels and financial descriptions.
- `public/order.json` describes the fictional order. The blank PDF and synthetic signatures are in `public/documents` and `public/images`. No external service is required for the sample images. The viewer requests its rendering library from Syncfusion's CDN and includes local fallback files.

## Verify and serve

```sh
npm test
npm run build
npm run test:hosting
npm run preview
```

The preview server serves `dist/po/browser` at the root and under `/custom-signature/angular/`. It redirects the slashless prefix and preserves query parameters. Set `HOST` and `PORT` to override the default localhost port 4200. The example server is intended for local demonstration.
