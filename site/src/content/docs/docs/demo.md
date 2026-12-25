---
title: "Without a server"
description: "Let visitors try the editor on a plain page. Their changes stay in their own browser."
---

This is how [the first page of this site](/) works. It suits demos and samples. Nothing is saved for anyone else.

```js
import { local } from 'pagepoke/local';

window.pagepoke = local({
  key: 'my-demo',              // the name to keep it under in the browser
  content,                     // one object: { look, order, hero, team... }
  config: { parts: {}, look: {} },
  draw: (content) => { document.querySelector('#page').innerHTML = render(content); },
});

const script = document.createElement('script');
script.type = 'module';
script.src = '/pagepoke.js'; // node_modules/pagepoke/dist/pagepoke.js, copied to your public folder
document.body.append(script);
```

`window.pagepoke` must be there before the script starts. `render` is your own function that makes the HTML, with the [marks](/docs/marks/) in it. Make the words safe for HTML yourself, and use `rich()` for longer texts.

There are no pages in this mode, only parts, blocks, texts, links, photos and the look. If you change `content` later, old changes in people's browsers are dropped.

Any button with `data-pagepoke` starts editing.

## In a frame

Pagepoke also works inside a frame, so your own panel can sit beside the page. The site manager in our [sample juice bar](https://pulp-street.krag.lk/demo/) does this.
