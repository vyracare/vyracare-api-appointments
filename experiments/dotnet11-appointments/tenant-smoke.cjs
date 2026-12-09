const crypto = require('node:crypto');
const key = 'synthetic-appointments-pilot-never-use-for-real';
function token(tenant, complete = true) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const payload = {sub: 'synthetic-user', iss: 'synthetic', aud: 'synthetic', exp: Math.floor(Date.now() / 1000) + 600, tenant_id: tenant};
  if (complete) { payload.membership_id = 'synthetic-membership'; payload.tenant_role = 'admin'; }
  const input = `${encode({alg:'HS256',typ:'JWT'})}.${encode(payload)}`;
  return `${input}.${crypto.createHmac('sha256', key).update(input).digest('base64url')}`;
}
async function request(path, bearer, method = 'GET', body) {
  const headers = {};
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  if (body) headers['content-type'] = 'application/json';
  const response = await fetch(`http://127.0.0.1:51902${path}`, {method, headers, body: body && JSON.stringify(body)});
  const text = await response.text();
  return {status: response.status, body: text ? JSON.parse(text) : null};
}
(async () => {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { await request('/health'); ready = true; break; } catch { await new Promise(resolve => setTimeout(resolve, 500)); }
  }
  if (!ready) throw Error('API did not start');
  const assert = (condition, label) => { if (!condition) throw Error(label); };
  const path = '/api/appointments', a = token('synthetic-a'), b = token('synthetic-b');
  assert((await request(path)).status === 401, 'anonymous access');
  assert((await request(path, token('synthetic-a', false))).status === 403, 'incomplete tenant context');
  const startsAt = new Date(Date.now() + 30 * 60 * 1000);
  const appointment = {patientId:'synthetic-patient', employeeId:'synthetic-employee', proceedingId:'synthetic-procedure',
    patientName:'Synthetic Patient', phoneNumber:'00000000000', startsAt:startsAt.toISOString(),
    endsAt:new Date(startsAt.getTime() + 30 * 60 * 1000).toISOString(), reminderOffsetValue:1, reminderOffsetUnit:'Hours'};
  const created = await request(path, a, 'POST', appointment);
  assert(created.status === 201 && created.body?.id, `create appointment: ${created.status}`);
  const id = created.body.id;
  assert((await request(`${path}/${id}`, a)).status === 200, 'owner access');
  assert((await request(`${path}/${id}`, b)).status === 404, 'cross-tenant id access');
  const otherList = await request(path, b);
  assert(otherList.status === 200 && Array.isArray(otherList.body) && otherList.body.length === 0, 'cross-tenant listing');
  assert((await request(`${path}/${id}/status`, b, 'PATCH', {status:'Confirmed'})).status === 404, 'cross-tenant status');
  assert((await request(`${path}/${id}/status`, a, 'PATCH', {status:'Confirmed'})).status === 200, 'owner status');
  const ownNotifications = await request(`${path}/notifications/unread`, a);
  const otherNotifications = await request(`${path}/notifications/unread`, b);
  assert(ownNotifications.status === 200 && ownNotifications.body.length === 1, 'owner unread notification');
  assert(otherNotifications.status === 200 && otherNotifications.body.length === 0, 'cross-tenant notifications');
  assert((await request(`${path}/${id}/notifications/read`, b, 'POST')).status === 404, 'cross-tenant mark read');
  assert((await request(`${path}/${id}/notifications/read`, a, 'POST')).status === 204, 'owner mark read');
  assert((await request(`${path}/notifications/unread`, a)).body.length === 0, 'unread count after read');
  console.log('Synthetic appointments tenant and notification smoke passed');
})().catch(error => { console.error(error.message); process.exitCode = 1; });
