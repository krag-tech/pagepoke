---
title: "What Pagepoke is"
description: "Pagepoke is a small editor that sits on your own website. Click a text and type, drag a block, choose where a button goes."
---

Pagepoke puts a small editor on top of your own website. You keep your design and your code. People who may edit click the page and change it.

It has three pieces:

1. **Your texts, in files.** They sit next to your code, so Git remembers every change.
2. **Marks on your page.** They say what may change: `<h1 data-edit="hero.title">`.
3. **A connection to your site.** It saves the files, and asks your login who may edit.

## Where to start

| Your site | Start here | Where people edit |
|---|---|---|
| Astro | [Your first Astro site](/docs/astro/) | On your computer, then publish |
| Plain PHP | [Your first PHP site](/docs/php/) | Online, behind your login |
| Sroute or Karch | [Sroute and Karch](/docs/karch/) | Online, behind your login |
| Express or another Node server | [Node servers](/docs/node/) | Online, behind your login |

## Is it right for you?

It fits sites of up to a few hundred pages that you build yourself: company sites, shops with a simple menu, landing pages.

It doesn't fit WordPress and other systems that keep their content in a database. It has no accounts of its own, no approval steps and no translations. The site must be at the root of its domain, not in a folder such as `/blog`.

Pagepoke is new. Keep your content in Git, so you can always go back.
