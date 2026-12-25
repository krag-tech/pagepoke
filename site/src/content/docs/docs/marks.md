---
title: "Marks"
description: "Every mark Pagepoke understands, and the helpers that write them."
---

Marks tell Pagepoke what may change. The value is the place in your content: `team.people.0.name` is the name of the first person.

| Mark | Meaning |
|---|---|
| `<html data-page="home">` | The hidden name of this page. Needed |
| `data-edit="hero.title"` | Text you can type over |
| `data-rich` | With `data-edit`: the text may have bold, italic and links |
| `data-item="team.people.0"` | A block that can move, be copied or deleted |
| `data-photo="team.people.0.photo"` | A picture that can be replaced |
| `data-part="team"` | A section that can move or be hidden |
| `data-goes="hero.buttonTo"` with `data-to="part:contact"` | A link whose target you choose |

## Let the helpers write them

The helpers give the marks only while someone may edit. Visitors get clean HTML.

| PHP | Astro and Node | Gives |
|---|---|---|
| `$page->text('a.b')` | `page.get('a.b')` | The words. PHP makes them safe for HTML; in Astro that happens by itself |
| `$page->rich('a.b')` | `page.rich('a.b')` | A longer text as safe HTML |
| `$page->edit('a.b')` | `page.edit('a.b')` | The mark for a text |
| `$page->editRich('a.b')` | `page.editRich('a.b')` | The marks for a longer text |
| `$page->each('a.list')` | `page.each('a.list')` | The places in a list: `a.list.0`, `a.list.1` |
| `$page->item($at)` | `page.item(at)` | The mark for a block |
| `$page->photo('a.photo')` | `page.photo('a.photo')` | The mark for a picture |
| `$page->parts()` | `page.parts()` | The sections to show, in order |
| `$page->part('team')` | `page.part('team')` | The section's `id` and mark |
| `$page->link('a.buttonTo')` | `page.link('a.buttonTo')` | `href` and the marks for a link |
| `$page->menu()` | `page.menu()` | The menu, with `at`, `label`, `href`, `current` and `gone` |
| `$page->html()` | `page.html()` | Colours and the page's name, for the `html` tag |
| `$page->script()` | Astro adds it by itself | The editor |

In PHP they give text to print. In Node they give an object: spread it in Astro, or use `attributes()` to make text of it.

`gone` is true for a menu word that visitors can't see. Show it pale while editing.

## After a change

Pagepoke loads the page again and swaps the `header`, `main` and `footer` that are directly in `body`. Add `data-refresh` to other blocks in `body` that show content. If it finds none, it reloads the page.

Scripts inside the swapped blocks don't run again. Listen on `document` instead of on a button, and your script keeps working.
