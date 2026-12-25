# Pagepoke

A website editor that works on the page itself: click something and change it. Built for Astro.

| Folder | What it is |
|---|---|
| `editor` | Pagepoke, the editor |
| `src`, `content`, `public` | Soft Landing, the sample site it edits |

    npm install
    npm run dev      # open http://localhost:4321 and press "Edit this page"
    npm run build    # the finished site is in dist

- **Click any text** and type. Enter saves, Escape goes back.
- **Select words** in a longer text for bold, italic or a link.
- **Click a button or menu word** to change it, and choose where it goes from the list. Links remember the part, so they keep working when things move.
- **Click a photo** to replace it.
- **Drag the handle** beside a block to move it. Press the handle to copy or delete the block.
- **Point at a section** for arrows that move it, and a button that hides it.
- **Pages** lists every page and adds new ones, empty or as a copy.
- **This page** holds the address, the texts for Google, and whether the page is shown and in the menu.
- **Parts, Look and Site** hold the hidden sections, the colours and letters, and the email and social links.
- **Phone** shows the page on a phone. Cmd+Z and Cmd+Shift+Z undo and redo.

Everything is saved in `content/site.yaml` and `content/pages`, so every change shows up in Git. There is also a form editor at `/keystatic`.

The editor runs only with `npm run dev` on your own computer. The published site is plain files, without a login, a database or the editor.

Before going live, turn off "This is a sample" under Site, set `SITE_URL` when building, and add a form address if you don't want messages to open an email app.

## How the page tells Pagepoke what can change

Marks are added only while editing, and never reach the published site:

| Mark | Meaning |
|---|---|
| `data-edit="hero.title"` | Text you can type over |
| `data-rich` | The text may have bold, italic and links |
| `data-item="team.people.0"` | A block you can move, copy or delete |
| `data-photo="team.people.0.photo"` | A picture you can replace |
| `data-part="team"` | A section you can move or hide |
| `data-goes="hero.buttonTo"` | A link whose target you choose from a list |

## Pages and addresses

Each page is one file in `content/pages`. The file name is the page's hidden name, and it never changes. The address can.

- **Links keep the hidden name**, such as `page:home#plans` or `part:contact`, so a new address never breaks one. Type or pick one of your own addresses in a text and Pagepoke does the same there.
- **A changed address forwards by itself.** The old address is kept with the page it leads to, so forwards never go in a chain or a circle.
- **Deleting a page** first shows the links that lead to it, and asks where its visitors should go.
- **A new page stays hidden** until it has its own title and description. Links to a hidden page don't show, and buttons open the email instead.
- **The build stops** when two pages share an address or a link leads nowhere.

On Cloudflare and Netlify the forwards are real 301s, through `_redirects`. On other hosts a small page at the old address does the same.

## Where it stands

Pagepoke is young. Today it is a starter: copy this folder and change the sample site. `editor/save.mjs` still knows the names of the sample's sections, and it runs on your own computer only. It has no login, so don't put the editing server on the internet.

## Licence

MIT. Made by [KRAG](https://krag.lk).
