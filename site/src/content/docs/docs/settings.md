---
title: "Settings"
description: "What pagepoke.json can have. Leave out what you do not need."
---

`pagepoke.json` says what the panels show. Leave something out and its panel disappears.

```json
{
  "parts": { "breads": "breads", "contact": "contact" },
  "look": {
    "accent": { "label": "Main colour", "css": "--accent", "text": "#1c1a17" },
    "letters": { "label": "Letters", "choices": { "soft": "Soft", "strong": "Strong" } }
  },
  "fields": {
    "brand": { "label": "Name of the site" },
    "email": { "label": "Email", "kind": "email" },
    "footer.facebook": { "label": "Facebook", "kind": "https", "optional": true }
  },
  "switches": { "sample": "Hide this site from Google" },
  "reserved": ["api"]
}
```

| Setting | Meaning |
|---|---|
| `parts` | Your sections, and the anchor of each: `/#breads`. A section that isn't in a page's `order` stays where it is, after the others |
| `look` | Colours and choices, kept under `look` in the site file |
| `look` → `css` | The CSS variable that gets the colour |
| `look` → `text` | The colour of the words on top. Colours that make them hard to read are refused |
| `look` → `choices` | A list instead of a colour. Your page decides what each one does |
| `fields` | Texts for the **Site** panel. `kind` is `email` or `https` |
| `switches` | On and off, kept in the site file. Your page decides what they do |
| `reserved` | First words of addresses that pages may not take, such as `api` |

For other folders, Node also reads `content` and `public` here. In PHP you give them to `new Site()`.
