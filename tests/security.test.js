const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL ||= 'postgresql://user:pass@127.0.0.1:5432/dwaya_test';
process.env.JWT_SECRET ||= 'test-secret-with-at-least-32-characters';

const { pool } = require('../dist/config/db.js');
const app = require('../dist/app.js').default;

let queryHandler = async () => ({ rows: [], rowCount: 0 });
pool.query = (...args) => queryHandler(...args);

let server;
let baseUrl;

function token(role, pharmacieId = null, id = randomUUID()) {
  return jwt.sign(
    { id, role, pharmacie_id: pharmacieId },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
}

async function request(path, options = {}) {
  const headers = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: response.status, body };
}

test.before(async () => {
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('SEC-01: un PATIENT ne peut pas modifier un stock', async () => {
  queryHandler = async () => ({ rows: [], rowCount: 0 });
  const response = await request(`/api/stock/${randomUUID()}/${randomUUID()}`, {
    method: 'PUT',
    token: token('PATIENT'),
    body: { statut: 'DISPONIBLE' },
  });
  assert.equal(response.status, 403);
});

test('SEC-02: un PHARMACIEN ne peut pas modifier une autre officine', async () => {
  queryHandler = async () => ({ rows: [], rowCount: 0 });
  const attache = randomUUID();
  const autre = randomUUID();
  const response = await request(`/api/stock/${autre}/${randomUUID()}`, {
    method: 'PUT',
    token: token('PHARMACIEN', attache),
    body: { statut: 'RUPTURE' },
  });
  assert.equal(response.status, 403);

  queryHandler = async () => ({
    rows: [{ id: randomUUID(), nom: 'Paracétamol', statut: 'RUPTURE' }],
    rowCount: 1,
  });
  const autorise = await request(`/api/stock/${attache}/${randomUUID()}`, {
    method: 'PUT',
    token: token('PHARMACIEN', attache),
    body: { statut: 'RUPTURE' },
  });
  assert.equal(autorise.status, 200);
});

test('SEC-03: un AIDANT ne peut pas créer ni marquer une prise', async () => {
  queryHandler = async () => ({ rows: [], rowCount: 0 });
  const response = await request(`/api/prises/${randomUUID()}`, {
    method: 'PATCH',
    token: token('AIDANT'),
    body: { statut: 'PRIS' },
  });
  assert.equal(response.status, 403);

  const creation = await request('/api/prises', {
    method: 'POST',
    token: token('AIDANT'),
    body: {
      medicamentNom: 'Levothyrox',
      dosage: '50 µg',
      heure: '08:00',
    },
  });
  assert.equal(creation.status, 403);
});

test('SEC-04: un lien en attente ou révoqué bloque le planning', async () => {
  const aidantId = randomUUID();
  const patientId = randomUUID();
  queryHandler = async (sql) => {
    if (String(sql).includes('FROM liens_aidant l')) {
      return {
        rows: [
          {
            id: randomUUID(),
            patient_id: patientId,
            aidant_id: aidantId,
            statut: 'EN_ATTENTE',
            invite_par: patientId,
            cree_le: new Date().toISOString(),
            patient_nom: 'Salma',
            patient_email: 'salma@dwaya.tn',
          },
        ],
        rowCount: 1,
      };
    }
    return { rows: [], rowCount: 0 };
  };

  const enAttente = await request('/api/aidant/planning', {
    token: token('AIDANT', null, aidantId),
  });
  assert.equal(enAttente.status, 403);

  queryHandler = async () => ({ rows: [], rowCount: 0 });
  const revoque = await request('/api/aidant/planning', {
    token: token('AIDANT', null, aidantId),
  });
  assert.equal(revoque.status, 404);
});

test('SEC-05: une ordonnance appartenant à un autre compte est refusée', async () => {
  const proprietaire = randomUUID();
  const intrus = randomUUID();
  queryHandler = async () => ({
    rows: [
      {
        patient_id: proprietaire,
        mime_type: 'image/png',
        photo_data: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
      },
    ],
    rowCount: 1,
  });

  const response = await request(`/api/ordonnances/${randomUUID()}/photo`, {
    token: token('PATIENT', null, intrus),
  });
  assert.equal(response.status, 403);

  queryHandler = async () => ({
    rows: [
      {
        patient_id: intrus,
        mime_type: 'image/png',
        photo_data: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
      },
    ],
    rowCount: 1,
  });
  const autorise = await request(`/api/ordonnances/${randomUUID()}/photo`, {
    token: token('PATIENT', null, intrus),
  });
  assert.equal(autorise.status, 200);
});

test('F7: un aidant ne peut pas accepter une invitation qu’il a lui-même créée', async () => {
  const aidantId = randomUUID();
  queryHandler = async (sql) => {
    if (String(sql).includes('SELECT statut, invite_par, patient_id FROM liens_aidant')) {
      return {
        rows: [{ statut: 'EN_ATTENTE', invite_par: aidantId, patient_id: randomUUID() }],
        rowCount: 1,
      };
    }
    return { rows: [], rowCount: 0 };
  };

  const response = await request(`/api/aidant/lien/${randomUUID()}/accepter`, {
    method: 'POST',
    token: token('AIDANT', null, aidantId),
  });
  assert.equal(response.status, 403);
});
