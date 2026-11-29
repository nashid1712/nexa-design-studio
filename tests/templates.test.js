const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const Handlebars = require('handlebars');

const viewsRoot = path.join(__dirname, '..', 'views');
const sample = {
  title: 'Template check',
  year: 2026,
  currentAdmin: 'studio',
  csrfToken: 'test-token',
  categories: [{ _id: 'category-id', name: 'Posters', slug: 'posters' }],
  designs: [],
  contacts: [],
  stats: { designCount: 0, categoryCount: 1, newMessages: 0 },
  settings: { email: 'hello@example.com', instagram: 'nexa.design_studio', location: 'Earth', tagline: 'DREAM. DESIGN. INSPIRE.' },
  siteSettings: { email: 'hello@example.com', instagram: 'nexa.design_studio' },
  design: { _id: 'design-id', category: 'category-id', title: 'Sample' },
  flash: null,
  isNew: true,
  selectedCategory: '',
  selectedStatus: '',
  errorMessage: 'Something went wrong'
};

Handlebars.registerHelper('eq', (left, right) => String(left) === String(right));
Handlebars.registerHelper('formatDate', () => 'Nov 28, 2026');

function collectTemplates(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? collectTemplates(fullPath) : [fullPath];
  });
}

for (const partialPath of collectTemplates(path.join(viewsRoot, 'partials'))) {
  const name = path.basename(partialPath, '.hbs');
  Handlebars.registerPartial(name, fs.readFileSync(partialPath, 'utf8'));
}

test('all Handlebars views compile and render with representative data', () => {
  const templates = collectTemplates(viewsRoot).filter((file) => !file.includes(`${path.sep}partials${path.sep}`));
  assert.ok(templates.length > 0);
  for (const file of templates) {
    const render = Handlebars.compile(fs.readFileSync(file, 'utf8'));
    assert.doesNotThrow(() => render(sample), path.relative(viewsRoot, file));
  }
});
