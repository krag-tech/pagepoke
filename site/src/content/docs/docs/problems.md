---
title: "Problems"
description: "What to check when the button is missing, a save fails or a change does not show."
---

## There is no Edit button

- Is `data-page` on the `html` tag? Look at the page's source.
- Does `/__edit/pagepoke.js` open in the browser?
- PHP and Node: does `allow` give `true` for you? In PHP only `true` counts, not `1`.
- Astro: it is there with `astro dev`, not on the finished site.

## "Not allowed"

The change must come from the same address as the page. If a proxy is in front of your server, it must pass on the real host. For nginx: `proxy_set_header Host $host;`

## "You may not edit this site"

`allow` said no. On Node without `allow`, that is normal behind a proxy or when `NODE_ENV` is `production`.

## "Can't write" or "Something went wrong on the server"

The server may not write in `content`, `content/pages` or `public/photos`. The server's log says which one.

## A text can't be clicked

Its `data-edit` must be a place that exists in the content, and it can't be inside another element with `data-edit`.

## Bold and links show as stars and brackets

Show the text with `rich()`, and mark it with `editRich()`. Its name in the content must be `text`.

## A script on the page stops after a change

Pagepoke swaps parts of the page. See [after a change](/docs/marks/#after-a-change).

## Something else

[Open an issue on GitHub](https://github.com/krag-tech/pagepoke/issues) and say what you did, what you expected and what happened.
