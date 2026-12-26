# Front end

| Folder | Content |
| --- | --- |
| `src/pages` | One file for each page, in `personal` and `dealer` |
| `src/components` | Shared parts: buttons, fields, tables, drawers, side panel |
| `src/charts` | Charts drawn as SVG |
| `src/store` | Signed-in user (`Session`) and records (`Store`) |
| `src/lib` | Requests, forms, checks, dates, files, theme |
| `src/data` | Lists for choices and menus |

## Main parts

| Part | Task |
| --- | --- |
| `lib/api.js` | Every request. Adds the forgery token, renews an ended login once and turns failures into plain messages |
| `store/Session.jsx` | Finds the signed-in user, signs out, switches profile |
| `store/Store.jsx` | Loads the records of one profile, sends a change, then loads again. Offers undo |
| `components/Guard.jsx` | Opens a page only for the right role. The server checks again |
| `lib/useServerForm.js` | Form values, checks, errors of the server, and protection against sending twice |
| `lib/validate.js` | The same input rules as the server, so mistakes show at once |
| `public/sw.js` | Shows an offline page. It never keeps records on the device |

## Style

Variable names have no capital letters, apart from React components and hooks. Prettier formats the code and oxlint checks it. Colours are defined once in `index.css`, for light and dark.
