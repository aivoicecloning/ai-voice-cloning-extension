# AI Voice Cloning: Chrome extension

**[Live service: aivoicecloning.dev](https://aivoicecloning.dev)** · [Website repository](https://github.com/aivoicecloning/ai-voice-cloning-frontend) · [Backend repository](https://github.com/aivoicecloning/ai-voice-cloning-backend)

The whole service of [aivoicecloning.dev](https://aivoicecloning.dev) in a tab or in the side panel of Chrome, and a menu
that sends selected text from any website to a project.

## How it behaves

- The icon opens the service in a tab, the second press closes it. A button in the header moves it to the side panel and
  back; the icon then opens and closes what was chosen last.
- Select a text, press the right button, choose **AI Voice Cloning** and a project. Nothing opens: a note on the page says
  that the text is saved.
- A project keeps texts, and every text keeps its recordings: it can be voiced many times. A tab shows all projects as a
  tree, the side panel opens the same tree from a button that names what is opened.
- Texts that are ticked can be merged, deleted or voiced together. A merged text keeps the recordings of all its parts.
  Nothing is voiced until the person presses the button.
- Under the mouse a project or a text shows its buttons for renaming and deleting, a recording shows the one for renaming.
  A name is changed in its place, without windows: leaving the field saves it, Escape keeps the old one. The name of a
  text does not change its words.
- Recordings are shown only under the studio: those of the opened text, or of the whole project when none is opened.
- Whoever runs out of tokens chooses a package in the extension itself. The page where the card is entered opens in a new
  tab. Preparing it takes the payment system several seconds, and until then the person can cancel. After the payment the
  tab closes, and the person is back where they were, with the tokens.
- The sample of a new voice can be recorded louder and cleaned from background noise. This happens in the browser.
- Whoever has it in the plan trains an own voice from a long recording. The work goes on when the window is closed.
- The account is shared with the website: whoever has signed in there is signed in here. Telegram works only that way, the
  button leads to the website. API keys and settings are there as well.

- After the installation the page `/welcome` of the website opens and shows how to pin the icon. After the removal Chrome
  opens `/uninstall`, where the person can say why.
- Nothing is cloned, trained or sold without a ticked agreement to the documents of the website. An order carries their
  version, `LEGAL_VERSION` in `src/shared/config.ts`: change it together with the one of the website.

## Run

```bash
cp .env.example .env    # fill in the client identifier of Google
pnpm install
pnpm build
```

Open `chrome://extensions`, turn on the developer mode, press "Load unpacked" and choose the folder `dist`.

The identifier in the Chrome Web Store is `hgokaclcmmgklkhoojpniamomgbmmgfb`. A local build has the same one with the public
key of the store in `EXTENSION_KEY` (Developer Dashboard, Package, View public key). Signing in needs
`https://hgokaclcmmgklkhoojpniamomgbmmgfb.chromiumapp.org/` among the authorized redirect URIs of the Google client.

## Structure

| Folder | Contents |
|---|---|
| `src/background` | The worker: requests to the website, signing in, the menu, the tab and the panel |
| `src/app` | The interface, one for the tab and the side panel |
| `src/content` | `page.ts` shows notes on a web page, `site.ts` tells the worker about changes on our website |
| `src/shared` | Messages between the parts, types, languages |
| `messages` | Texts in 30 languages |
| `public/_locales` | Name, short and long description for the Chrome Web Store in 55 languages |

```
tab, side panel ──┐
                  ├─► background worker ─► website
content scripts ──┘
```

The parts never talk to each other or to the network directly; a lint rule forbids `fetch` in `app` and `content`. The one
exception is the long recording for the training of a voice: up to 95 MB do not fit in a message to the worker, and Chrome
stops a worker whose request takes too long, so the page sends it itself through `src/shared/http.ts`.
Content scripts may ask the worker for very little, because a web page cannot be trusted. That a payment is over is only a
hint too: the worker acts on it only in a tab that it has opened itself, and whether the order is paid is asked from the
website.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e   # needs Docker and a running service, see e2e/run.mjs
```

## Release

1. Set `version` in `package.json`, for example `0.0.1`. The manifest takes it from there.
2. Commit everything.
3. `pnpm release` puts `v.0.0.1.zip` for the Chrome Web Store into `EXTENSION_RELEASES_DIR` and
   sets the tag `v.0.0.1` on the commit. It refuses to run with uncommitted changes or a version that is already released.
4. `git push origin v.0.0.1`

## Licence

[AGPL-3.0](LICENSE)
