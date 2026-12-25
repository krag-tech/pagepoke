export const config = {
  parts: { does: 'what-it-does', links: 'links', safe: 'who-can-edit' },
  look: {
    paint: { label: 'Page colour', css: '--paint', text: '#2b0a26' },
    letters: { label: 'Letters', choices: { wide: 'Wide', normal: 'Normal', narrow: 'Narrow' } },
  },
};
export const content = {
  look: { paint: '#ff6fb0', letters: 'wide' },
  order: ['does', 'links', 'safe'],
  hero: {
    title: 'Poke the page. It changes.',
    text: 'Pagepoke is a small editor that sits on your own website. Click a text and type. Drag a block. Choose where a button goes. **This page is the demo.**',
    button: 'Get the code',
    buttonTo: 'url:https://github.com/krag-tech/pagepoke',
  },
  does: {
    visible: true, title: 'What you can poke',
    items: [
      { title: 'Texts', text: 'Click and type. Select words to make them bold, italic or a link.' },
      { title: 'Blocks', text: 'Take the handle beside one and drag it. Press the handle to copy or delete.' },
      { title: 'Buttons', text: 'Change the words, then choose a part, a page, your email or another website.' },
      { title: 'Photos', text: 'Click one and pick another from your computer.' },
      { title: 'Sections', text: 'Move them up and down, or hide one until you need it.' },
      { title: 'Pages', text: 'Add, copy, hide and delete them, with the texts Google shows.' },
    ],
  },
  links: {
    visible: true, title: 'Rename a page and no link breaks',
    text: 'A link keeps the page’s hidden name, not its address. When the address changes, every link follows and the old address forwards by itself.',
    items: [
      { title: 'You wrote', text: 'A menu word that goes to **Prices**' },
      { title: 'Pagepoke keeps', text: 'The hidden name of that page' },
      { title: 'You rename it', text: 'From /prices to /fees' },
      { title: 'Visitors get', text: '/fees everywhere, and /prices still works' },
    ],
  },
  safe: {
    visible: true, title: 'Your login decides who can edit',
    text: 'Pagepoke has no accounts of its own. On a PHP or Node site it asks your login first. Visitors never get the editor or its marks.',
    items: [
      { title: 'Two people edit at once', text: 'The second is told to reload, so nobody’s work is written over.' },
      { title: 'Another website tries to use your login', text: 'It is refused. Changes must come from your own address.' },
      { title: 'Someone uploads a program as a photo', text: 'It is refused. The file itself is checked, not its name.' },
      { title: 'You delete the wrong page', text: 'Press undo. It comes back with its links.' },
    ],
  },
};
export type Content = typeof content;
