import { collection, config, fields, singleton } from '@keystatic/core';

const line = (label: string, description?: string) => fields.text({ label, description });
const long = (label: string) => fields.text({ label, multiline: true });
const goes = fields.text({ label: 'Goes to', description: 'part:plans (on this page), page:home, page:home#plans, email, or url:https://...' });
const show = fields.checkbox({ label: 'Show this part', defaultValue: true });
const lines = (label: string) => fields.array(fields.text({ label: 'Line' }), { label, itemLabel: (p) => p.value || 'Empty line' });

export default config({
  storage: { kind: 'local' },
  ui: { brand: { name: 'Soft Landing' } },
  singletons: {
    site: singleton({
      label: 'The whole site',
      path: 'content/site',
      format: { data: 'yaml' },
      schema: {
        sample: fields.checkbox({ label: 'This is sample content', description: 'Shows a note on top and hides the site from Google.', defaultValue: true }),
        brand: line('Name'),
        email: line('Email'),
        formAction: line('Form address', 'From a form service such as Formspree. Leave empty to open the visitor’s email app.'),
        look: fields.object({ accent: line('Main colour, like #ff6b1a'), sky: line('Sky colour'), ground: line('Ground colour'), letters: fields.select({ label: 'Letters', options: [{ label: 'Road sign', value: 'road' }, { label: 'Soft', value: 'soft' }, { label: 'Strong', value: 'strong' }], defaultValue: 'road' }) }, { label: 'Look' }),
        nav: fields.array(fields.object({ label: line('Words'), to: goes }), { label: 'Menu', itemLabel: (p) => p.fields.label.value }),
        footer: fields.object({ facebook: line('Facebook address'), instagram: line('Instagram address'), x: line('X address') }, { label: 'Links' }),
      },
    }),
  },
  collections: {
    pages: collection({
      label: 'Pages',
      path: 'content/pages/*',
      slugField: 'name',
      format: { data: 'yaml' },
      schema: {
        name: fields.slug({ name: { label: 'Name' }, slug: { label: 'Hidden name', description: 'Links use this. Never change it on a page that exists. For a new address, use "This page" in Pagepoke, which also forwards the old one.' } }),
        address: line('Address', 'Like /prices. Changing it here does not forward the old address by itself.'),
        old: fields.array(line('Old address'), { label: 'Old addresses that lead here', itemLabel: (p) => p.value }),
        draft: fields.checkbox({ label: 'Not shown on the website yet' }),
        title: line('Title for Google and browser tabs'),
        description: long('Description for Google'),
        order: fields.array(fields.select({ label: 'Part', options: ['steps', 'offer', 'team', 'quotes', 'plans'].map((v) => ({ label: v, value: v })), defaultValue: 'steps' }), { label: 'Order of the parts', itemLabel: (p) => p.value }),
        hero: fields.object({ title: line('Headline'), text: long('Text'), button: line('Button'), buttonTo: goes }, { label: 'Top' }),
        steps: fields.object({ visible: show, title: line('Title'), items: fields.array(fields.object({ title: line('Step'), text: long('Text') }), { label: 'Steps', itemLabel: (p) => p.fields.title.value }) }, { label: 'Steps' }),
        offer: fields.object({ visible: show, title: line('Title'), groups: fields.array(fields.object({ title: line('Group'), items: lines('Lines') }), { label: 'Groups', itemLabel: (p) => p.fields.title.value }) }, { label: 'What you get' }),
        team: fields.object({ visible: show, title: line('Title'), people: fields.array(fields.object({ name: line('Name'), role: line('Job'), text: long('Text'), photo: fields.image({ label: 'Photo', directory: 'public/photos', publicPath: '/photos/' }) }), { label: 'People', itemLabel: (p) => p.fields.name.value }) }, { label: 'Team' }),
        quotes: fields.object({ visible: show, title: line('Title'), items: fields.array(fields.object({ text: long('Real words from a customer'), name: line('Name') }), { label: 'Quotes', itemLabel: (p) => p.fields.name.value }) }, { label: 'Customers' }),
        plans: fields.object({ visible: show, title: line('Title'), text: long('Text'), items: fields.array(fields.object({ name: line('Plan'), price: line('Price'), per: line('Paid'), best: fields.checkbox({ label: 'Stand out' }), button: line('Button'), buttonTo: goes, features: lines('Lines') }), { label: 'Plans', itemLabel: (p) => p.fields.name.value }) }, { label: 'Prices' }),
        contact: fields.object({ visible: show, title: line('Title'), text: long('Text'), button: line('Button') }, { label: 'Contact' }),
      },
    }),
  },
});
