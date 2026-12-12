// Prints the three n8n workflows as JSON, all switched off.
// Usage: OWNER_EMAIL=you@example.com node deploy/n8n/build.mjs
const email = process.env.OWNER_EMAIL;
if (!email) throw new Error("Set OWNER_EMAIL");
const APP = process.env.APP_URL ?? "https://toffeepix.com";
const GOOGLE = { googleOAuth2Api: { id: "JzWJKhBdEw7yZBUK", name: "Google account" } };
const MAIL_KEY = { httpHeaderAuth: { id: "UciMailToken01", name: "UCI mail token" } };
const REPORT_KEY = { httpHeaderAuth: { id: "UciReportToken01", name: "UCI report token" } };

const MAIL = `
function mail(subject, html) {
  const b64 = (t) => Buffer.from(t, 'utf8').toString('base64');
  const msg = ['From: ${email}', 'To: ${email}', 'Subject: =?UTF-8?B?' + b64(subject) + '?=', 'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(html)].join('\\r\\n');
  return [{ json: { raw: Buffer.from(msg, 'utf8').toString('base64').replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '') } }];
}`;

const HEALTH = `${MAIL}
const res = $input.first().json;
const data = (res.body || {}).data || {};
const problem = res.statusCode !== 200 ? 'The app is not answering (code ' + (res.statusCode || 'none') + ').'
  : data.ok ? null : 'Jobs have been waiting ' + data.waitingSec + ' seconds, so the worker may be stuck.';
// Two bad checks in a row before an email, then one email when it recovers.
const memory = $getWorkflowStaticData('global');
const bad = problem ? (memory.bad || 0) + 1 : 0;
const wasDown = memory.down === true;
memory.bad = bad;
if (problem && bad >= 2 && !wasDown) { memory.down = true; return mail('ToffeePix has a problem', '<p>' + problem + '</p><p><a href="${APP}">${APP}</a></p>'); }
if (!problem && wasDown) { memory.down = false; return mail('ToffeePix is back', '<p>It is working again.</p>'); }
return [];`;

const REPORT = `${MAIL}
const res = $input.first().json;
if (res.statusCode !== 200) return mail('ToffeePix: no report today', '<p>The report address answered with code ' + (res.statusCode || 'none') + '.</p>');
const d = res.body.data;
const line = (k, v) => '<tr><td style="padding:4px 24px 4px 0;color:#667085">' + k + '</td><td style="padding:4px 0;text-align:right"><b>' + v + '</b></td></tr>';
const rows = [['New people', d.newPeople + ' (' + d.people + ' in all)'], ['Made', d.made], ['Failed', d.failed], ['Approved', d.approved], ['Credits used', d.creditsSpent], ['Paid', 'Rs ' + d.revenueInr + ' in ' + d.payments], ['AI cost', '$' + d.costUsd], ['Gross profit', '$' + d.grossProfitUsd], ['Files stored', d.storedMb + ' MB'], ['Credits people still hold', d.creditsUnspent]];
return mail('ToffeePix, last 24 hours: ' + d.made + ' made, ' + d.newPeople + ' new', '<table style="font:15px Arial,sans-serif">' + rows.map((r) => line(r[0], r[1])).join('') + '</table>');`;

// The only email this can send is a reset link to our own site, whatever it is asked.
const RESET = `
const { to, kind, link } = $input.first().json.body || {};
if (kind !== 'reset' || !/^[^\\s@<>,;"]+@[^\\s@<>,;"]+$/.test(to || '') || !/^https:\\/\\/[^\\s"<>]+$/.test(link || '') || !link.startsWith('${APP}/reset?token=')) return [];
const b64 = (t) => Buffer.from(t, 'utf8').toString('base64');
const html = '<div style="font:16px/1.5 Arial,sans-serif;color:#111827"><p>Someone asked to change the password for your ToffeePix account.</p><p><a href="' + link + '" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#2563eb;color:#fff;text-decoration:none">Choose a new password</a></p><p>The link works for one hour. If this was not you, ignore this email and nothing changes.</p></div>';
const msg = ['From: =?UTF-8?B?' + b64('ToffeePix') + '?= <${email}>', 'To: ' + to, 'Subject: =?UTF-8?B?' + b64('Choose a new ToffeePix password') + '?=', 'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(html)].join('\\r\\n');
return [{ json: { raw: Buffer.from(msg, 'utf8').toString('base64').replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '') } }];`;

const full = { timeout: 30000, response: { response: { fullResponse: true, neverError: true, responseFormat: "json" } } };
const get = (name, url, credentials) => ({ name, type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, onError: "continueRegularOutput", parameters: { url, ...(credentials ? { authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth" } : {}), options: full }, ...(credentials ? { credentials } : {}) });
const code = (name, jsCode) => ({ name, type: "n8n-nodes-base.code", typeVersion: 2, parameters: { jsCode } });
const send = { name: "Email the owner", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, credentials: GOOGLE, parameters: { method: "POST", url: "https://gmail.googleapis.com/gmail/v1/users/me/messages/send", authentication: "predefinedCredentialType", nodeCredentialType: "googleOAuth2Api", sendBody: true, specifyBody: "json", jsonBody: "={{ JSON.stringify({ raw: $json.raw }) }}", options: { timeout: 30000 } } };
const every = (name, expression) => ({ name, type: "n8n-nodes-base.scheduleTrigger", typeVersion: 1.2, parameters: { rule: { interval: [{ field: "cronExpression", expression }] } } });
const manual = { name: "Run now", type: "n8n-nodes-base.manualTrigger", typeVersion: 1, parameters: {} };

const hook = { name: "Reset asked for", type: "n8n-nodes-base.webhook", typeVersion: 2, webhookId: "uci-studio-mail", credentials: MAIL_KEY, parameters: { httpMethod: "POST", path: "uci-studio-mail", authentication: "headerAuth", responseMode: "lastNode", options: {} } };

function workflow(id, name, trigger, steps) {
  const to = (node) => ({ main: [[{ node, type: "main", index: 0 }]] });
  const nodes = [trigger, manual, ...steps].map((n, i) => ({ ...n, id: `${id}-${i}`, position: i === 1 ? [0, 200] : [i === 0 ? 0 : (i - 1) * 240, 0] }));
  const connections = { [trigger.name]: to(steps[0].name), [manual.name]: to(steps[0].name), ...Object.fromEntries(steps.slice(0, -1).map((s, i) => [s.name, to(steps[i + 1].name)])) };
  return { id, name, active: false, nodes, connections, settings: { executionOrder: "v1", timezone: "Asia/Kolkata", saveDataSuccessExecution: "none", saveDataErrorExecution: "all" } };
}

console.log(JSON.stringify([
  workflow("UciHealthAlert01", "ToffeePix - Health alert (every 10 min)", every("Every 10 minutes", "*/10 * * * *"), [get("Check the app", `${APP}/api/v1/health`), code("Decide", HEALTH), send]),
  workflow("UciDailyReport01", "ToffeePix - Daily report (09:00 IST)", every("Daily 09:00 IST", "0 9 * * *"), [get("Get the numbers", `${APP}/api/v1/internal/report`, REPORT_KEY), code("Write the email", REPORT), send]),
  workflow("UciPasswordMail01", "ToffeePix - Password reset email", hook, [code("Write the email", RESET), { ...send, name: "Email the person" }]),
], null, 1));
