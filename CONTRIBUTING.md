# Contributing to Typens / TypeLens

## Local development

```bash
npm install
npm run build
```

Load the `dist/` folder as an unpacked extension from `chrome://extensions` (Developer mode).

For iterative work:

```bash
npm run watch
```

Reload the extension after structural changes.

## Bug reports

Please include:
- browser and version
- the page URL where the issue happened
- expected vs actual behavior
- screenshot/video when possible
- console errors (extension service worker/content script) if relevant
