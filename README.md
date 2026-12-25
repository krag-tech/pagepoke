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
- **Parts, Look and Page** hold the hidden sections, the colours and letters, and the texts for Google.
- **Phone** shows the page on a phone. Cmd+Z and Cmd+Shift+Z undo and redo.

Everything is saved in `content/page.yaml`, so every change shows up in Git. There is also a form editor at `/keystatic`.

The editor runs only with `npm run dev` on your own computer. The published site is plain files, without a login, a database or the editor.

Before going live, turn off "This is sample content" in `/keystatic`, set `SITE_URL` when building, and add a form address if you don't want messages to open an email app.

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

Links store what they point to, such as `part:plans`, and never the address. When an address changes, the links still work.
