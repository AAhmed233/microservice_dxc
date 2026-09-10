// =============================================================================
// Tests du flux de validation de virement par email (Agent 4 -> Agent 5).
//
// Ce harnais execute le VRAI code des nodes n8n, extrait tel quel des fichiers
// JSON du repo (pas une reimplementation separee qui pourrait diverger), avec
// des mocks minimalistes de $input / $env / require() / $getWorkflowStaticData.
// L'envoi d'email est mocke (aucun reseau) : voir send-real-email-manual.js
// pour un test d'envoi SMTP reel, une fois SMTP_PASSWORD renseigne dans .env.
//
// Usage : node n8n/tests/transfer-email-validation.test.js
// =============================================================================
const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const wf04 = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'n8n/Workflows/BANKING-CHAT-04-SECURE-TRANSFER.json'), 'utf-8'));
const wf05 = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'n8n/Workflows/BANKING-CHAT-05-TRANSFER-CONFIRMATION.json'), 'utf-8'));

function codeOf(wf, id) {
  const n = wf.nodes.find((x) => x.id === id);
  if (!n) throw new Error('node not found: ' + id);
  return n.parameters.jsCode;
}

const validateA2ACode = codeOf(wf04, 'validate-a2a-and-prepare');
const sendEmailCode = codeOf(wf04, 'send-validation-email-agent4');
const draftStateMachineCode = codeOf(wf05, 'cf11b1ee-dcf0-4105-9f74-50146b2ab075');

// --- Mocks n8n minimalistes -------------------------------------------------
function makeRunner(code, { items = [], env = {}, staticData = {} } = {}) {
  const $input = { first: () => ({ json: items[0] }) };
  const fakeRequire = (name) => {
    if (name === 'crypto') return require('crypto');
    if (name === 'email-service') return env.__emailServiceMock;
    throw new Error('module not allowed in test mock: ' + name);
  };
  const $getWorkflowStaticData = () => staticData;
  const fn = new Function(
    '$input', '$env', 'require', '$getWorkflowStaticData', 'console',
    'return (async () => {\n' + code + '\n})()'
  );
  return fn($input, env, fakeRequire, $getWorkflowStaticData, console);
}

let pass = 0;
let fail = 0;
function check(label, cond, detail) {
  if (cond) {
    pass++;
    console.log('  [OK]   ' + label);
  } else {
    fail++;
    console.log('  [FAIL] ' + label + (detail ? ' -- ' + JSON.stringify(detail) : ''));
  }
}

(async () => {
  console.log('=== Test 1: valid transfer -> PENDING_CONFIRMATION + email sent ===');

  const a2a = {
    protocolVersion: '1.0', taskId: 't1', correlationId: 'c1', sessionId: 's1',
    sourceAgent: 'banking-read-agent', targetAgent: 'secure-transfer-agent', intent: 'CREATE_TRANSFER',
    authenticationContext: { authenticationPresent: true, subjectFingerprint: 'user:malak.drissi' },
    transferType: 'OWN_ACCOUNTS',
    paymentDraft: { sourceAccountId: 10, destinationAccountId: 20, amount: 100, currency: 'MAD' },
    checks: { sourceAccountAccessible: true, destinationAccountAccessible: true, amountValid: true, balanceObserved: true },
    display: { sourceAccountLabel: 'Compte ****0101', beneficiaryLabel: 'Compte ****0102' }
  };
  const inputForValidate = {
    sessionId: 's1', correlationId: 'c1', _authToken: 'fake.jwt.token',
    originalMessage: 'Transfer 100 MAD from my first account to my second account',
    _a2a: a2a
  };

  const [r1] = await makeRunner(validateA2ACode, { items: [inputForValidate] });
  check('_store present', !!r1.json._store, r1.json);
  check('_reply.status = AWAITING_CONFIRMATION (equivalent PENDING_CONFIRMATION)',
    r1.json._reply && r1.json._reply.status === 'AWAITING_CONFIRMATION', r1.json._reply);
  check('otpCode generated (6 digits)', /^\d{6}$/.test(r1.json._store.otpCode), r1.json._store.otpCode);
  check('otpToken generated', typeof r1.json._store.otpToken === 'string' && r1.json._store.otpToken.length >= 32);
  check('message localized in English (input message language detected correctly)',
    /confirmation email has been sent/i.test(r1.json._reply.message), r1.json._reply.message);

  const sentEmails = [];
  const emailServiceMock = {
    sendTransferValidationEmail: async (params) => {
      sentEmails.push(params);
      return { messageId: '<mock-message-id@test>' };
    }
  };
  const [r2] = await makeRunner(sendEmailCode, {
    items: [r1.json],
    env: { WEBHOOK_URL: 'http://localhost:5678/', TRANSFER_OTP_RECIPIENT: 'malakdrissi2005@gmail.com', __emailServiceMock: emailServiceMock }
  });
  check('_emailSent === true', r2.json._emailSent === true, r2.json);
  check('email sent to malakdrissi2005@gmail.com',
    sentEmails.length === 1 && sentEmails[0].toEmail === 'malakdrissi2005@gmail.com', sentEmails);
  check('email contains the OTP code', sentEmails[0] && sentEmails[0].code === r1.json._store.otpCode);
  check('confirmation URL points to the Agent 5 webhook',
    sentEmails[0] && sentEmails[0].confirmUrl.includes('/webhook/transfer-confirm?confirmationId='));

  console.log('');
  console.log('=== Security: email send failure => NO draft is created ===');
  const failingEmailService = { sendTransferValidationEmail: async () => { throw new Error('SMTP auth failed (mock)'); } };
  const [r3] = await makeRunner(sendEmailCode, {
    items: [r1.json],
    env: { WEBHOOK_URL: 'http://localhost:5678/', TRANSFER_OTP_RECIPIENT: 'malakdrissi2005@gmail.com', __emailServiceMock: failingEmailService }
  });
  check('_emailSent === false on SMTP failure', r3.json._emailSent === false, r3.json);
  check('errorCode EMAIL_SEND_FAILED, no _store propagated further',
    r3.json._reply && r3.json._reply.errorCode === 'EMAIL_SEND_FAILED' && r3.json._store === undefined, r3.json);

  console.log('');
  console.log('=== Draft storage in workflow 05 (Draft State Machine, UNCHANGED code) ===');
  const staticData = { drafts: {} };
  await makeRunner(draftStateMachineCode, { items: [{ _store: r1.json._store }], staticData });
  check('draft stored with status PENDING',
    staticData.drafts[r1.json._store.confirmationId] && staticData.drafts[r1.json._store.confirmationId].status === 'PENDING');

  console.log('');
  console.log('=== Test 2: wrong code (999999) ===');
  const [rWrong] = await makeRunner(draftStateMachineCode, {
    items: [{
      confirmationId: r1.json._store.confirmationId, sessionId: 's1', subjectFingerprint: 'user:malak.drissi',
      confirmed: true, authenticationPresent: true, _authToken: 'fresh.jwt.token',
      otpCode: '999999'
    }],
    staticData
  });
  check('wrong code rejected (errorCode OTP_INVALID)', rWrong.json.errorCode === 'OTP_INVALID', rWrong.json);
  check('status returned AWAITING_CONFIRMATION (retry allowed)', rWrong.json.status === 'AWAITING_CONFIRMATION', rWrong.json);
  check('draft still PENDING after a wrong attempt', staticData.drafts[r1.json._store.confirmationId].status === 'PENDING');
  check('otpAttempts counter incremented', staticData.drafts[r1.json._store.confirmationId].otpAttempts === 1);

  console.log('');
  console.log('=== Test 3: expired code/link ===');
  staticData.drafts[r1.json._store.confirmationId].otpExpiresAt = Date.now() - 1000;
  staticData.drafts[r1.json._store.confirmationId].expiresAt = Date.now() - 1000;
  const [rExpired] = await makeRunner(draftStateMachineCode, {
    items: [{
      confirmationId: r1.json._store.confirmationId, sessionId: 's1', subjectFingerprint: 'user:malak.drissi',
      confirmed: true, authenticationPresent: true, _authToken: 'fresh.jwt.token',
      otpCode: r1.json._store.otpCode
    }],
    staticData
  });
  check('rejected as expired (errorCode CONFIRMATION_EXPIRED)', rExpired.json.errorCode === 'CONFIRMATION_EXPIRED', rExpired.json);
  check('message mentions the expired window', /d[ée]lai|expir/i.test(rExpired.json.message), rExpired.json.message);

  console.log('');
  console.log('=== Test 4: successful confirmation (fresh draft, correct code) ===');
  const [rFresh] = await makeRunner(validateA2ACode, { items: [inputForValidate] });
  const staticData2 = { drafts: {} };
  await makeRunner(draftStateMachineCode, { items: [{ _store: rFresh.json._store }], staticData: staticData2 });
  const [rConfirmOk] = await makeRunner(draftStateMachineCode, {
    items: [{
      confirmationId: rFresh.json._store.confirmationId, sessionId: 's1', subjectFingerprint: 'user:malak.drissi',
      confirmed: true, authenticationPresent: true, _authToken: 'fresh.jwt.token',
      otpCode: rFresh.json._store.otpCode
    }],
    staticData: staticData2
  });
  check('transitions to execution (_execute === true)', rConfirmOk.json._execute === true, rConfirmOk.json);
  check('draft internal status = EXECUTING (blocks double-click)',
    staticData2.drafts[rFresh.json._store.confirmationId].status === 'EXECUTING');

  const [rDouble] = await makeRunner(draftStateMachineCode, {
    items: [{
      confirmationId: rFresh.json._store.confirmationId, sessionId: 's1', subjectFingerprint: 'user:malak.drissi',
      confirmed: true, authenticationPresent: true, _authToken: 'fresh.jwt.token',
      otpCode: rFresh.json._store.otpCode
    }],
    staticData: staticData2
  });
  check('double confirmation rejected (errorCode CONFIRMATION_IN_PROGRESS)', rDouble.json.errorCode === 'CONFIRMATION_IN_PROGRESS', rDouble.json);

  console.log('');
  console.log('=== SUMMARY === ' + pass + ' OK / ' + fail + ' FAIL');
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.error('TEST HARNESS ERROR:', e);
  process.exit(2);
});
