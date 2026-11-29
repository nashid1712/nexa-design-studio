const test = require('node:test');
const assert = require('node:assert/strict');

const mongoUri = process.env.TEST_MONGODB_URI;

test('admin can change username and password, log out, and sign in with updated credentials', {
  skip: !mongoUri
}, async () => {
  process.env.NODE_ENV = 'test';
  process.env.SESSION_SECRET = 'password-change-integration-test-session-secret';
  process.env.MONGODB_URI = mongoUri;

  const mongoose = require('mongoose');
  const bcrypt = require('bcryptjs');
  const Admin = require('../models/Admin');
  const app = require('../app');
  const usernameSuffix = Date.now();
  const username = `nexa-${usernameSuffix}`;
  const updatedUsername = `nexa-new-${usernameSuffix}`;
  const existingUsername = `nexa-taken-${usernameSuffix}`;
  const oldPassword = 'Old secure password 29!';
  const newPassword = 'New secure password 84!';
  let server;
  let admin;
  let existingAdmin;

  async function getCsrfToken(baseUrl, cookie) {
    const response = await fetch(`${baseUrl}/admin/login`, {
      headers: cookie ? { cookie } : {}
    });
    const html = await response.text();
    return {
      cookie: cookie || response.headers.get('set-cookie').split(';')[0],
      token: html.match(/name="_csrf" value="([^"]+)"/)[1]
    };
  }

  async function signIn(baseUrl, identity, password) {
    const { cookie, token } = await getCsrfToken(baseUrl);
    const response = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: token, identity, password }),
      redirect: 'manual'
    });
    return { response, cookie: response.headers.get('set-cookie').split(';')[0] };
  }

  try {
    await mongoose.connect(mongoUri);
    admin = await Admin.create({
      username,
      email: `${username}@example.test`,
      passwordHash: await bcrypt.hash(oldPassword, 12)
    });
    existingAdmin = await Admin.create({
      username: existingUsername,
      email: `${existingUsername}@example.test`,
      passwordHash: await bcrypt.hash('Another secure password 31!', 12)
    });
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const anonymous = await getCsrfToken(baseUrl);
    const blockedUsernameResponse = await fetch(`${baseUrl}/admin/settings/username`, {
      method: 'POST',
      headers: { cookie: anonymous.cookie, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: anonymous.token,
        currentUsername: username,
        newUsername: updatedUsername,
        confirmNewUsername: updatedUsername
      }),
      redirect: 'manual'
    });
    assert.equal(blockedUsernameResponse.status, 302);
    assert.equal(blockedUsernameResponse.headers.get('location'), '/admin/login');

    const blockedResponse = await fetch(`${baseUrl}/admin/settings/password`, {
      method: 'POST',
      headers: { cookie: anonymous.cookie, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        _csrf: anonymous.token,
        currentPassword: oldPassword,
        newPassword,
        confirmNewPassword: newPassword
      }),
      redirect: 'manual'
    });
    assert.equal(blockedResponse.status, 302);
    assert.equal(blockedResponse.headers.get('location'), '/admin/login');

    let { response: loginResponse, cookie } = await signIn(baseUrl, username, oldPassword);
    assert.equal(loginResponse.status, 302);
    assert.equal(loginResponse.headers.get('location'), '/admin');

    const settingsResponse = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    const settingsHtml = await settingsResponse.text();
    assert.equal(settingsResponse.status, 200);
    assert.match(settingsHtml, /Account information/);
    assert.match(settingsHtml, /Change username/);
    assert.match(settingsHtml, /name="currentUsername"/);
    assert.match(settingsHtml, /name="newUsername"/);
    assert.match(settingsHtml, /name="confirmNewUsername"/);
    assert.match(settingsHtml, /Change admin password/);
    assert.match(settingsHtml, /name="currentPassword"/);
    assert.match(settingsHtml, /name="newPassword"/);
    assert.match(settingsHtml, /name="confirmNewPassword"/);
    assert.match(settingsHtml, /src="\/js\/admin\.js"/);
    assert.doesNotMatch(settingsHtml, new RegExp(oldPassword));
    assert.doesNotMatch(settingsHtml, new RegExp(newPassword));
    let token = settingsHtml.match(/<form method="post" action="\/admin\/settings\/username"[^>]*>[\s\S]*?name="_csrf" value="([^"]+)"/)[1];
    const duplicateUsernameResponse = await fetch(`${baseUrl}/admin/settings/username`, {
      method: 'POST',
      headers: {
        cookie,
        referer: `${baseUrl}/admin/settings`,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        _csrf: token,
        currentUsername: username,
        newUsername: existingUsername,
        confirmNewUsername: existingUsername
      }),
      redirect: 'manual'
    });
    assert.equal(duplicateUsernameResponse.status, 302);
    assert.equal(new URL(duplicateUsernameResponse.headers.get('location'), baseUrl).pathname, '/admin/settings');
    const duplicateUsernamePage = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    assert.match(await duplicateUsernamePage.text(), /That username is already in use/);
    assert.equal((await Admin.findById(admin._id)).username, username);
    assert.equal(await Admin.countDocuments({ username: existingUsername }), 1);

    const wrongCurrentUsernameResponse = await fetch(`${baseUrl}/admin/settings/username`, {
      method: 'POST',
      headers: {
        cookie,
        referer: `${baseUrl}/admin/settings`,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        _csrf: token,
        currentUsername: 'not-the-current-username',
        newUsername: updatedUsername,
        confirmNewUsername: updatedUsername
      }),
      redirect: 'manual'
    });
    assert.equal(wrongCurrentUsernameResponse.status, 302);
    const wrongCurrentUsernamePage = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    assert.match(await wrongCurrentUsernamePage.text(), /The current username does not match your admin account/);
    assert.equal((await Admin.findById(admin._id)).username, username);

    const mismatchedUsernameResponse = await fetch(`${baseUrl}/admin/settings/username`, {
      method: 'POST',
      headers: {
        cookie,
        referer: `${baseUrl}/admin/settings`,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        _csrf: token,
        currentUsername: username,
        newUsername: updatedUsername,
        confirmNewUsername: 'not-the-same'
      }),
      redirect: 'manual'
    });
    assert.equal(mismatchedUsernameResponse.status, 302);
    const mismatchedUsernamePage = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    assert.match(await mismatchedUsernamePage.text(), /New username and confirmation do not match/);
    assert.equal((await Admin.findById(admin._id)).username, username);

    const usernameChangedResponse = await fetch(`${baseUrl}/admin/settings/username`, {
      method: 'POST',
      headers: {
        cookie,
        referer: `${baseUrl}/admin/settings`,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        _csrf: token,
        currentUsername: username,
        newUsername: updatedUsername,
        confirmNewUsername: updatedUsername
      }),
      redirect: 'manual'
    });
    assert.equal(usernameChangedResponse.status, 302);
    const usernameChangedPageResponse = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    const usernameChangedPage = await usernameChangedPageResponse.text();
    assert.match(usernameChangedPage, /Admin username changed successfully/);
    assert.match(usernameChangedPage, new RegExp(`>${updatedUsername}<`));
    assert.equal((await Admin.findById(admin._id)).username, updatedUsername);
    assert.equal(await Admin.countDocuments({ username: updatedUsername }), 1);
    assert.equal(await bcrypt.compare(oldPassword, (await Admin.findById(admin._id).select('+passwordHash')).passwordHash), true);

    const previousUsernameLogin = await signIn(baseUrl, username, oldPassword);
    assert.equal(previousUsernameLogin.response.status, 302);
    assert.equal(previousUsernameLogin.response.headers.get('location'), '/admin/login');
    const updatedUsernameLogin = await signIn(baseUrl, updatedUsername, oldPassword);
    assert.equal(updatedUsernameLogin.response.status, 302);
    assert.equal(updatedUsernameLogin.response.headers.get('location'), '/admin');
    cookie = updatedUsernameLogin.cookie;

    const updatedSettingsResponse = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    const updatedSettingsHtml = await updatedSettingsResponse.text();
    token = updatedSettingsHtml.match(/<form method="post" action="\/admin\/settings\/password"[^>]*>[\s\S]*?name="_csrf" value="([^"]+)"/)[1];
    assert.match(settingsHtml, /data-password-toggle="currentPassword"/);
    assert.match(settingsHtml, /data-password-toggle="newPassword"/);
    assert.match(settingsHtml, /data-password-toggle="confirmNewPassword"/);

    const wrongCurrentResponse = await fetch(`${baseUrl}/admin/settings/password`, {
      method: 'POST',
      headers: {
        cookie,
        referer: `${baseUrl}/admin/settings`,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        _csrf: token,
        currentPassword: 'not the current password',
        newPassword,
        confirmNewPassword: newPassword
      }),
      redirect: 'manual'
    });
    assert.equal(wrongCurrentResponse.status, 302);
    const wrongCurrentPage = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    assert.match(await wrongCurrentPage.text(), /The current password is incorrect/);
    let unchanged = await Admin.findById(admin._id).select('+passwordHash');
    assert.equal(await bcrypt.compare(oldPassword, unchanged.passwordHash), true);

    const mismatchResponse = await fetch(`${baseUrl}/admin/settings/password`, {
      method: 'POST',
      headers: {
        cookie,
        referer: `${baseUrl}/admin/settings`,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        _csrf: token,
        currentPassword: oldPassword,
        newPassword,
        confirmNewPassword: 'a different password'
      }),
      redirect: 'manual'
    });
    assert.equal(mismatchResponse.status, 302);
    assert.ok(new URL(mismatchResponse.headers.get('location')).pathname === '/admin/settings');
    const mismatchPage = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    assert.match(await mismatchPage.text(), /New password and confirmation do not match/);
    unchanged = await Admin.findById(admin._id).select('+passwordHash');
    assert.equal(await bcrypt.compare(oldPassword, unchanged.passwordHash), true);

    const shortPasswordResponse = await fetch(`${baseUrl}/admin/settings/password`, {
      method: 'POST',
      headers: {
        cookie,
        referer: `${baseUrl}/admin/settings`,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        _csrf: token,
        currentPassword: oldPassword,
        newPassword: 'short7!',
        confirmNewPassword: 'short7!'
      }),
      redirect: 'manual'
    });
    assert.equal(shortPasswordResponse.status, 302);
    const shortPasswordPage = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    assert.match(await shortPasswordPage.text(), /at least 8 characters/);
    unchanged = await Admin.findById(admin._id).select('+passwordHash');
    assert.equal(await bcrypt.compare(oldPassword, unchanged.passwordHash), true);

    const changedResponse = await fetch(`${baseUrl}/admin/settings/password`, {
      method: 'POST',
      headers: {
        cookie,
        referer: `${baseUrl}/admin/settings`,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        _csrf: token,
        currentPassword: oldPassword,
        newPassword,
        confirmNewPassword: newPassword
      }),
      redirect: 'manual'
    });
    assert.equal(changedResponse.status, 302);
    assert.equal(changedResponse.headers.get('location'), '/admin/settings');

    const changedPageResponse = await fetch(`${baseUrl}/admin/settings`, { headers: { cookie } });
    const changedPageHtml = await changedPageResponse.text();
    assert.match(changedPageHtml, /Admin password changed successfully/);

    const updatedAdmin = await Admin.findById(admin._id).select('+passwordHash');
    assert.notEqual(updatedAdmin.passwordHash, newPassword);
    assert.equal(await bcrypt.compare(oldPassword, updatedAdmin.passwordHash), false);
    assert.equal(await bcrypt.compare(newPassword, updatedAdmin.passwordHash), true);
    assert.equal(await Admin.countDocuments({ username: updatedUsername }), 1);

    const oldLogin = await signIn(baseUrl, username, oldPassword);
    assert.equal(oldLogin.response.status, 302);
    assert.equal(oldLogin.response.headers.get('location'), '/admin/login');

    const newLogin = await signIn(baseUrl, username, newPassword);
    assert.equal(newLogin.response.status, 302);
    assert.equal(newLogin.response.headers.get('location'), '/admin/login');

    const updatedPasswordLogin = await signIn(baseUrl, updatedUsername, newPassword);
    assert.equal(updatedPasswordLogin.response.status, 302);
    assert.equal(updatedPasswordLogin.response.headers.get('location'), '/admin');
    const dashboardResponse = await fetch(`${baseUrl}/admin`, { headers: { cookie: updatedPasswordLogin.cookie } });
    const dashboardHtml = await dashboardResponse.text();
    const logoutToken = dashboardHtml.match(/<form action="\/admin\/logout" method="post"[^>]*>[\s\S]*?name="_csrf" value="([^"]+)"/)[1];
    const logoutResponse = await fetch(`${baseUrl}/admin/logout`, {
      method: 'POST',
      headers: {
        cookie: updatedPasswordLogin.cookie,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({ _csrf: logoutToken }),
      redirect: 'manual'
    });
    assert.equal(logoutResponse.status, 302);
    assert.equal(logoutResponse.headers.get('location'), '/admin/login');
    const loggedOutDashboard = await fetch(`${baseUrl}/admin`, {
      headers: { cookie: updatedPasswordLogin.cookie },
      redirect: 'manual'
    });
    assert.equal(loggedOutDashboard.status, 302);
    assert.equal(loggedOutDashboard.headers.get('location'), '/admin/login');
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (admin) await Admin.deleteOne({ _id: admin._id });
    if (existingAdmin) await Admin.deleteOne({ _id: existingAdmin._id });
    if (mongoose.connection.readyState) await mongoose.disconnect();
  }
});
