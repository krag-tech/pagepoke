<?php /** @var Krag\Pagepoke\Page $page */ ?>
<!doctype html>
<html lang="en"<?= $page->html() ?>>
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= $page->text('title') ?></title><meta name="description" content="<?= $page->text('description') ?>">
  <style>
    *{box-sizing:border-box}body{margin:0;font:1.1rem/1.6 Georgia,serif;color:#14201a;background:#f4f1e8}h1,h2,h3,p{margin:0}a{color:inherit}
    header,section,footer{width:min(100% - 2.5rem,62rem);margin-inline:auto}header{display:flex;flex-wrap:wrap;gap:1.5rem;padding:1.4rem 0}header b{margin-right:auto}nav{display:flex;gap:1.5rem}.gone{opacity:.4}
    .top{background:var(--accent);padding:5rem 0}.top p{max-width:34rem;margin:1.2rem 0 1.8rem}h1{font-size:clamp(2.6rem,7vw,5rem);line-height:1.02;letter-spacing:-.02em}h2{font-size:2.2rem}
    .btn{display:inline-block;background:#14201a;color:#fff;padding:.8rem 1.4rem;text-decoration:none}main>section{padding:4rem 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:2rem;margin-top:1.6rem}.grid article{border-top:3px solid #14201a;padding-top:.8rem}footer{padding:2rem 0 5rem}
  </style>
</head>
<body>
<header>
  <b<?= $page->edit('brand') ?>><?= $page->text('brand') ?></b>
  <nav><?php foreach ($page->menu() as $m) { ?><a<?= $page->item($m['at']).$page->edit("$m[at].label").$page->link("$m[at].to") ?><?= $m['gone'] ? ' class="gone"' : '' ?>><?= $m['label'] ?></a> <?php } ?></nav>
</header>
<main>
  <div class="top"><section>
    <h1<?= $page->edit('hero.title') ?>><?= $page->text('hero.title') ?></h1>
    <p<?= $page->editRich('hero.text') ?>><?= $page->rich('hero.text') ?></p>
    <a class="btn"<?= $page->edit('hero.button').$page->link('hero.buttonTo') ?>><?= $page->text('hero.button') ?></a>
  </section></div>
<?php foreach ($page->parts() as $part) { ?>
  <section<?= $page->part($part) ?>>
    <h2<?= $page->edit("$part.title") ?>><?= $page->text("$part.title") ?></h2>
<?php if ($part === 'services') { ?>
    <div class="grid"><?php foreach ($page->each('services.items') as $at) { ?><article<?= $page->item($at) ?>><h3<?= $page->edit("$at.title") ?>><?= $page->text("$at.title") ?></h3><p<?= $page->editRich("$at.text") ?>><?= $page->rich("$at.text") ?></p></article><?php } ?></div>
<?php } else { ?>
    <p<?= $page->editRich("$part.text") ?>><?= $page->rich("$part.text") ?></p>
<?php } ?>
  </section>
<?php } ?>
</main>
<footer>© <?= date('Y') ?> <?= $page->text('brand') ?></footer>
<?= $page->script() ?>
</body>
</html>
