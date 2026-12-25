---
title: "Content files"
description: "How your texts are kept: the site file, the pages, links and longer texts."
---

Node uses YAML and PHP uses JSON. The names inside are the same.

| File | What it is |
|---|---|
| `content/site.yaml` | What every page shares: name, email, menu, colours |
| `content/pages/home.yaml` | The first page |
| `content/pages/p1a2b3c4d5.yaml` | Another page. The file name is its hidden name |
| `content/new-page.yaml` | What a new page starts with |

## A page

| Name | Meaning |
|---|---|
| `name` | Its name in the menu and the lists |
| `address` | Where it is, such as `/prices`. The first page has `/` |
| `title`, `description` | What Google and the browser tab show |
| `draft` | `true` hides it from visitors |
| `old` | Addresses it had before. They forward here |
| `order` | The sections that can move, in order |

Everything else is yours. A section is a name with `visible` and `title`, and whatever your page needs:

```yaml
team:
  visible: true
  title: Who you will meet
  people:
    - { name: Nimali, text: Bakes the bread., photo: '' }
```

## Names with a meaning

| Name | Meaning |
|---|---|
| `text` | A longer text. It can have bold, italic and links |
| `to`, or ends with `To` | Where a link goes. The words of `buttonTo` are in `button` |
| `photo`, or ends with `Photo` | A picture |

## Links

A link says what it leads to, never the address:

| Write | Leads to |
|---|---|
| `page:home` | A page |
| `page:home#team` | A section of a page |
| `part:team` | A section of this page. Not in the menu, because the menu is on every page |
| `email` | The email in `site.yaml` |
| `url:https://example.com` | Another website |

## Longer texts

`**bold**`, `*italic*` and `[words](https://example.com)`. A link to your own page is `[words](page:home)`. You can also type `/prices` while editing, and Pagepoke keeps the page for you. Everything else is shown as plain text, so nobody can add code.
