---
title: "Who can edit"
description: "How Pagepoke keeps other people out, and what you must do yourself."
---

Pagepoke has no accounts. **`allow` decides, and it asks your own login.**

```php
fn () => ($_SESSION['role'] ?? '') === 'admin'
```
```js
serve(site, { allow: (req) => req.session?.role === 'admin' })
```

It must give `true` only for people who may change everything. Pagepoke doesn't have smaller rights, such as one page per person.

## What Pagepoke does

| If | Then |
|---|---|
| A visitor opens the page | No marks, no editor, and saving is refused |
| Another website tries to use an editor's login | Refused, because the change doesn't come from your address |
| Two people edit at once | The second is told to reload |
| Someone types code into a text | It is shown as plain words |
| Someone sends a program as a photo | Refused. The first bytes must be a picture, and it gets a new name |
| Someone asks for a file outside the content folder | Refused. Only places that exist in your content can change |

## What you must do

- Keep `content` outside the public folder.
- Use HTTPS.
- Limit how often someone can try a password. [Karch](https://karch.krag.lk/docs/login/) does this for you.
- Never put `astro dev` on the internet. It is for your own computer.
- Always set `allow` on a live Node server. Without it nobody can edit there, which is safe but not useful.

## The browser's own rules (CSP)

If your site sends a Content-Security-Policy, the editor needs `script-src 'self'`, `style-src 'unsafe-inline'` and `connect-src 'self'` for people who edit.

Found a security problem? Please write to info@krag.lk instead of opening an issue.
