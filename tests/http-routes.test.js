process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-secret-with-more-than-thirty-two-characters';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/nexa-test';

const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const Category = require('../models/Category');
const Contact = require('../models/Contact');
const Design = require('../models/Design');
const SiteSettings = require('../models/SiteSettings');

const categories = [{ _id: 'category-posters', name: 'Posters', slug: 'posters', sortOrder: 0 }];
const designs = [{
  _id: 'design-sample',
  title: 'After Hours',
  description: 'An editorial poster concept.',
  category: { _id: 'category-posters', name: 'Posters', slug: 'posters' },
  imageUrl: 'https://res.cloudinary.com/nexa/image/upload/after-hours.jpg'
}];
let requestedDesignFilter;
let savedEnquiry;

function fakeQuery(rows) {
  return {
    populate() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean() { return Promise.resolve(rows); }
  };
}

Category.find = () => fakeQuery(categories);
Design.find = (filter) => {
  requestedDesignFilter = filter;
  return fakeQuery(filter && filter.category
    ? designs.filter((design) => design.category._id === String(filter.category))
    : designs);
};
SiteSettings.findOne = () => ({
  lean: async () => ({
    email: 'hello@nexa.example',
    location: 'Remote',
    instagram: 'nexa.design_studio',
    tagline: 'DREAM. DESIGN. INSPIRE.'
  })
});
Contact.create = async (enquiry) => {
  savedEnquiry = enquiry;
  return enquiry;
};

const app = require('../app');
let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('public portfolio renders content and filters by category', async () => {
  const allResponse = await fetch(baseUrl);
  const allHtml = await allResponse.text();
  assert.equal(allResponse.status, 200);
  assert.match(allHtml, /After Hours/);
  assert.match(allHtml, /nexa-logo\.png/);
  assert.match(allHtml, /DREAM\. DESIGN\. INSPIRE\./);

  const filteredResponse = await fetch(`${baseUrl}/?category=posters`);
  assert.equal(filteredResponse.status, 200);
  assert.deepEqual(requestedDesignFilter, { category: 'category-posters' });
});

test('admin login renders while dashboard access redirects to sign-in', async () => {
  const loginResponse = await fetch(`${baseUrl}/admin/login`);
  const loginHtml = await loginResponse.text();
  assert.equal(loginResponse.status, 200);
  assert.match(loginHtml, /Username or email/);
  assert.match(loginHtml, /nexa-logo\.png/);

  const dashboardResponse = await fetch(`${baseUrl}/admin`, { redirect: 'manual' });
  assert.equal(dashboardResponse.status, 302);
  assert.equal(dashboardResponse.headers.get('location'), '/admin/login');
});

test('contact enquiry requires CSRF and saves valid submissions', async () => {
  const formResponse = await fetch(`${baseUrl}/contact`);
  const formHtml = await formResponse.text();
  const sessionCookie = formResponse.headers.get('set-cookie').split(';')[0];
  const tokenMatch = formHtml.match(/name="_csrf" value="([^"]+)"/);
  assert.ok(tokenMatch);

  const invalidResponse = await fetch(`${baseUrl}/contact`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: sessionCookie },
    body: new URLSearchParams({
      name: 'Sam Example',
      email: 'sam@example.com',
      service: 'Posters',
      message: 'A project message with enough detail.'
    })
  });
  assert.equal(invalidResponse.status, 403);

  const submitResponse = await fetch(`${baseUrl}/contact`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: sessionCookie },
    body: new URLSearchParams({
      _csrf: tokenMatch[1],
      name: 'Sam Example',
      email: 'sam@example.com',
      service: 'Posters',
      message: 'A project message with enough detail.'
    }),
    redirect: 'manual'
  });
  assert.equal(submitResponse.status, 302);
  assert.equal(submitResponse.headers.get('location'), '/contact');
  assert.equal(savedEnquiry.email, 'sam@example.com');
});
