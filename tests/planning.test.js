/**
 * Tests F4 — Planning et rappels de medicaments.
 *
 * Aucune vraie notification n'est envoyee : le transport FCM est remplace par
 * un espion en memoire et la base PostgreSQL par un pool simule.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL ||= 'postgresql://user:pass@127.0.0.1:5432/dwaya_test';
process.env.JWT_SECRET ||= 'test-secret-with-at-least-32-characters';

const { pool } = require('../dist/config/db.js');
const app = require('../dist/app.js').default;
const firebaseAdmin = require('../dist/services/firebaseAdmin.js');
const rappelService = require('../dist/services/rappelService.js');
const tunisTime = require('../dist/utils/tunisTime.js');

// dotenv est charge par dist/config/db.js : on force l'absence de configuration
// Firebase reelle apres ce chargement pour ne jamais envoyer de notification.
delete process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

let queryImpl = async () => ({ rows: [], rowCount: 0 });
const executedQueries = [];

pool.query = async (sql, params) => {
  const text = String(sql);
  executedQueries.push({ sql: text, params: params ?? [] });
  return queryImpl(text, params ?? []);
};

let clientQueryImpl = async () => ({ rows: [], rowCount: 0 });
let releasedClients = 0;

pool.connect = async () => ({
  query: async (sql, params) => clientQueryImpl(String(sql), params ?? []),
  release: () => {
    releasedClients += 1;
  },
});

let server;
let baseUrl;

function authToken(role, id = randomUUID()) {
  return jwt.sign({ id, role, pharmacie_id: null }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

async function api(path, options = {}) {
  const headers = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.headers) Object.assign(headers, options.headers);
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  return { status: response.status, body };
}

function resetMocks() {
  executedQueries.length = 0;
  releasedClients = 0;
  queryImpl = async () => ({ rows: [], rowCount: 0 });
  clientQueryImpl = async () => ({ rows: [], rowCount: 0 });
  firebaseAdmin.setFcmTransportForTests(null);
}

test.before(async () => {
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end().catch(() => undefined);
});

// ---------------------------------------------------------------------------
// Fuseau horaire Africa/Tunis
// ---------------------------------------------------------------------------
test('TUNIS-01: conversion heure murale de Tunis vers UTC et formatage', () => {
  const utc = tunisTime.tunisWallClockToUtc(2026, 1, 15, 8, 0);
  assert.equal(utc.toISOString(), '2026-01-15T07:00:00.000Z');

  const ete = tunisTime.tunisWallClockToUtc(2026, 7, 1, 0, 30);
  assert.equal(ete.toISOString(), '2026-06-30T23:30:00.000Z');
  assert.equal(tunisTime.formatTunisDate(ete), '2026-07-01');
  assert.equal(tunisTime.formatTunisTime(ete), '00:30');

  assert.equal(tunisTime.formatTunisDate('2026-01-15T07:00:00.000Z'), '2026-01-15');
  assert.equal(tunisTime.formatTunisTime('2026-01-15T07:00:00.000Z'), '08:00');
  assert.equal(tunisTime.parseHeureTunis('08:30').hour, 8);
  assert.equal(tunisTime.parseHeureTunis('24:00'), null);
  assert.equal(tunisTime.parseHeureTunis('08:60'), null);
  assert.equal(tunisTime.parseHeureTunis('8:00'), null);
});

test('TUNIS-02: decalage de jours calendaires tunisiens sur un changement de mois', () => {
  const next = tunisTime.addDaysToTunisDate({ year: 2026, month: 12, day: 30 }, 3);
  assert.deepEqual(next, { year: 2027, month: 1, day: 2 });
});

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------
test('PERM-01: /api/prises exige une authentification', async () => {
  resetMocks();
  const response = await api('/api/prises');
  assert.equal(response.status, 401);
  assert.equal(executedQueries.length, 0);
});

test('PERM-02: seuls les PATIENT accedent au planning (AIDANT/PHARMACIEN refuses)', async () => {
  resetMocks();
  for (const role of ['AIDANT', 'PHARMACIEN']) {
    const token = authToken(role);

    assert.equal((await api('/api/prises', { token })).status, 403);
    assert.equal(
      (
        await api('/api/prises', {
          method: 'POST',
          token,
          body: { medicamentNom: 'Levothyrox', dosage: '50 µg', heure: '08:00' },
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await api(`/api/prises/${randomUUID()}`, {
          method: 'PATCH',
          token,
          body: { statut: 'PRIS' },
        })
      ).status,
      403,
    );
    assert.equal(
      (await api(`/api/prises/${randomUUID()}`, { method: 'DELETE', token })).status,
      403,
    );
    assert.equal(
      (
        await api(`/api/prises/serie/${randomUUID()}`, {
          method: 'DELETE',
          token,
        })
      ).status,
      403,
    );
  }
  assert.equal(executedQueries.length, 0);
});

// ---------------------------------------------------------------------------
// GET /api/prises
// ---------------------------------------------------------------------------
test('GET-01: retourne prises et series du patient connecte au format contrat', async () => {
  resetMocks();
  const patientId = randomUUID();
  const serieA = randomUUID();
  const serieB = randomUUID();

  queryImpl = async (sql) => {
    if (sql.includes('GROUP BY serie_id')) {
      return {
        rows: [
          {
            serie_id: serieA,
            medicament_nom: 'Metformine',
            dosage: '500 mg',
            premiere_prise: new Date('2026-01-15T07:00:00.000Z'),
            derniere_prise: new Date('2026-01-21T07:00:00.000Z'),
            total_prises: 7,
            prises_effectuees: 7,
          },
          {
            serie_id: serieB,
            medicament_nom: 'Levothyrox',
            dosage: '50 µg',
            premiere_prise: new Date('2026-01-15T05:30:00.000Z'),
            derniere_prise: new Date('2099-01-21T05:30:00.000Z'),
            total_prises: 7,
            prises_effectuees: 0,
          },
        ],
        rowCount: 2,
      };
    }
    if (sql.includes('FROM prises') && sql.includes('patient_id = $1')) {
      return {
        rows: [
          {
            id: randomUUID(),
            serie_id: serieA,
            medicament_nom: 'Metformine',
            dosage: '500 mg',
            heure_prevue: new Date('2026-01-15T07:00:00.000Z'),
            statut: 'PRIS',
            rappel_actif: true,
            rappel_envoye_le: new Date('2026-01-15T07:00:05.000Z'),
          },
        ],
        rowCount: 1,
      };
    }
    return { rows: [], rowCount: 0 };
  };

  const response = await api('/api/prises', { token: authToken('PATIENT', patientId) });
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(response.body).sort(), ['prises', 'series']);

  const prise = response.body.prises[0];
  assert.deepEqual(Object.keys(prise).sort(), [
    'dateTunis',
    'dosage',
    'heurePrevue',
    'heureTunis',
    'id',
    'medicamentNom',
    'rappelActif',
    'rappelEnvoyeLe',
    'serieId',
    'statut',
  ]);
  assert.equal(prise.heurePrevue, '2026-01-15T07:00:00.000Z');
  assert.equal(prise.dateTunis, '2026-01-15');
  assert.equal(prise.heureTunis, '08:00');
  assert.equal(prise.rappelEnvoyeLe, '2026-01-15T07:00:05.000Z');

  const [terminee, active] = response.body.series;
  assert.equal(terminee.serieId, serieA);
  assert.equal(terminee.heureTunis, '08:00');
  assert.equal(terminee.dateDebut, '2026-01-15');
  assert.equal(terminee.dateFin, '2026-01-21');
  assert.equal(terminee.totalPrises, 7);
  assert.equal(terminee.prisesEffectuees, 7);
  assert.equal(terminee.estTerminee, true);
  assert.equal(active.serieId, serieB);
  assert.equal(active.heureTunis, '06:30');
  assert.equal(active.estTerminee, false);

  // Chaque requete est bien scopee au patient du JWT.
  for (const query of executedQueries) {
    assert.deepEqual(query.params, [patientId]);
    assert.match(query.sql, /patient_id = \$1/);
  }
});

// ---------------------------------------------------------------------------
// POST /api/prises
// ---------------------------------------------------------------------------
test('POST-01: cree une serie de 7 prises quotidiennes a l heure de Tunis', async () => {
  resetMocks();
  const patientId = randomUUID();
  const inserts = [];

  clientQueryImpl = async (sql, params) => {
    if (sql.includes('INSERT INTO prises')) {
      inserts.push(params);
      const [id, patientIdParam, serieId, nom, dosage, heurePrevue, rappelActif] = params;
      return {
        rows: [
          {
            id,
            patient_id: patientIdParam,
            serie_id: serieId,
            medicament_nom: nom,
            dosage,
            heure_prevue: heurePrevue,
            statut: 'PREVU',
            rappel_actif: rappelActif,
            rappel_envoye_le: null,
          },
        ],
        rowCount: 1,
      };
    }
    return { rows: [], rowCount: 0 };
  };

  const response = await api('/api/prises', {
    method: 'POST',
    token: authToken('PATIENT', patientId),
    body: {
      medicamentNom: '  Levothyrox  ',
      dosage: '50 µg',
      heure: '08:00',
      rappelActif: true,
    },
  });

  assert.equal(response.status, 201);
  assert.equal(inserts.length, 7);
  assert.equal(response.body.prises.length, 7);
  assert.equal(response.body.serie.totalPrises, 7);
  assert.equal(response.body.serie.heureTunis, '08:00');
  assert.equal(response.body.serie.prisesEffectuees, 0);
  assert.equal(response.body.serie.estTerminee, false);

  const serieId = inserts[0][2];
  assert.equal(response.body.serie.serieId, serieId);
  for (let index = 0; index < inserts.length; index += 1) {
    const [id, pid, sid, nom, dosage, heurePrevue, rappelActif] = inserts[index];
    assert.equal(pid, patientId);
    assert.equal(sid, serieId);
    assert.equal(nom, 'Levothyrox');
    assert.equal(dosage, '50 µg');
    assert.equal(rappelActif, true);
    assert.ok(heurePrevue instanceof Date);
    assert.equal(heurePrevue.getUTCHours(), 7);
    assert.equal(heurePrevue.getUTCMinutes(), 0);
    assert.equal(inserts[index][0], id);
    if (index > 0) {
      const previous = inserts[index - 1][5];
      assert.equal(heurePrevue.getTime() - previous.getTime(), 24 * 60 * 60 * 1000);
    }
  }
  assert.equal(releasedClients, 1);
});

test('POST-02: valide les donnees manquantes ou invalides', async () => {
  resetMocks();
  const token = authToken('PATIENT');
  const invalidBodies = [
    {},
    { medicamentNom: 'A', dosage: '5 mg', heure: '08:00' },
    { medicamentNom: 'Amlodipine', heure: '08:00' },
    { medicamentNom: 'Amlodipine', dosage: '5 mg' },
    { medicamentNom: 'Amlodipine', dosage: '5 mg', heure: '25:00' },
    { medicamentNom: 'Amlodipine', dosage: '5 mg', heure: '8h00' },
    { medicamentNom: 'Amlodipine', dosage: '5 mg', heure: '08:00', rappelActif: 'oui' },
    { medicamentNom: 'Amlodipine', dosage: '5 mg', heure: '08:00', inconnu: true },
  ];

  for (const body of invalidBodies) {
    const response = await api('/api/prises', { method: 'POST', token, body });
    assert.equal(response.status, 400, JSON.stringify(body));
  }
  assert.equal(executedQueries.length, 0);
});

test('POST-03: une erreur SQL en transaction annule et renvoie une erreur propre', async () => {
  resetMocks();
  const statements = [];
  clientQueryImpl = async (sql) => {
    statements.push(sql);
    if (sql.includes('INSERT INTO prises')) {
      const error = new Error('invalid input syntax for type uuid');
      error.code = '22P02';
      throw error;
    }
    return { rows: [], rowCount: 0 };
  };

  const response = await api('/api/prises', {
    method: 'POST',
    token: authToken('PATIENT'),
    body: { medicamentNom: 'Amlodipine', dosage: '5 mg', heure: '09:00' },
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Identifiant ou valeur invalide.');
  assert.ok(statements.includes('BEGIN'));
  assert.ok(statements.includes('ROLLBACK'));
  assert.equal(releasedClients, 1);
});

// ---------------------------------------------------------------------------
// PATCH /api/prises/:id
// ---------------------------------------------------------------------------
test('PATCH-01: marque une prise PRIS uniquement pour son proprietaire', async () => {
  resetMocks();
  const patientId = randomUUID();
  const priseId = randomUUID();

  queryImpl = async (sql, params) => {
    if (sql.includes('UPDATE prises')) {
      return {
        rows: [
          {
            id: params[2],
            serie_id: randomUUID(),
            medicament_nom: 'Levothyrox',
            dosage: '50 µg',
            heure_prevue: new Date('2026-01-15T05:30:00.000Z'),
            statut: params[0],
            rappel_actif: true,
            rappel_envoye_le: null,
          },
        ],
        rowCount: 1,
      };
    }
    return { rows: [], rowCount: 0 };
  };

  const response = await api(`/api/prises/${priseId}`, {
    method: 'PATCH',
    token: authToken('PATIENT', patientId),
    body: { statut: 'PRIS' },
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.statut, 'PRIS');
  assert.equal(response.body.heureTunis, '06:30');
  const update = executedQueries.find((query) => query.sql.includes('UPDATE prises'));
  assert.equal(update.params[0], 'PRIS');
  assert.equal(update.params[1], null);
  assert.equal(update.params[2], priseId);
  assert.equal(update.params[3], patientId);
  assert.match(update.sql, /WHERE id = \$3 AND patient_id = \$4/);
});

test('PATCH-02: la prise d un autre patient reste introuvable (404)', async () => {
  resetMocks();
  queryImpl = async () => ({ rows: [], rowCount: 0 });

  const response = await api(`/api/prises/${randomUUID()}`, {
    method: 'PATCH',
    token: authToken('PATIENT'),
    body: { statut: 'PRIS' },
  });
  assert.equal(response.status, 404);
  assert.equal(response.body.error, 'Prise introuvable.');
});

test('PATCH-03: refuse les identifiants, statuts et corps invalides', async () => {
  resetMocks();
  const token = authToken('PATIENT');

  assert.equal(
    (await api('/api/prises/pas-un-uuid', { method: 'PATCH', token, body: { statut: 'PRIS' } }))
      .status,
    400,
  );
  assert.equal(
    (await api(`/api/prises/${randomUUID()}`, { method: 'PATCH', token, body: { statut: 'INVALIDE' } }))
      .status,
    400,
  );
  assert.equal(
    (await api(`/api/prises/${randomUUID()}`, { method: 'PATCH', token, body: {} })).status,
    400,
  );
  assert.equal(executedQueries.length, 0);
});

// ---------------------------------------------------------------------------
// DELETE /api/prises/:id et /api/prises/serie/:serieId
// ---------------------------------------------------------------------------
test('DELETE-01: supprime une prise isolee du patient connecte', async () => {
  resetMocks();
  const patientId = randomUUID();
  const priseId = randomUUID();

  queryImpl = async (sql, params) => {
    if (sql.startsWith('DELETE FROM prises WHERE id = $1 AND patient_id = $2')) {
      assert.deepEqual(params, [priseId, patientId]);
      return { rows: [{ id: priseId }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };

  const response = await api(`/api/prises/${priseId}`, {
    method: 'DELETE',
    token: authToken('PATIENT', patientId),
  });
  assert.equal(response.status, 204);
});

test('DELETE-02: supprime toute une serie via la route dediee', async () => {
  resetMocks();
  const patientId = randomUUID();
  const serieId = randomUUID();

  queryImpl = async (sql, params) => {
    if (sql.startsWith('DELETE FROM prises WHERE serie_id = $1 AND patient_id = $2')) {
      assert.deepEqual(params, [serieId, patientId]);
      return { rows: [{ id: randomUUID() }, { id: randomUUID() }], rowCount: 2 };
    }
    return { rows: [], rowCount: 0 };
  };

  const response = await api(`/api/prises/serie/${serieId}`, {
    method: 'DELETE',
    token: authToken('PATIENT', patientId),
  });
  assert.equal(response.status, 204);
  assert.equal(executedQueries.length, 1);
  assert.match(executedQueries[0].sql, /serie_id = \$1/);
});

test('DELETE-03: renvoie 404 si prise ou serie absente ou appartenant a un autre patient', async () => {
  resetMocks();
  queryImpl = async () => ({ rows: [], rowCount: 0 });
  const token = authToken('PATIENT');

  assert.equal((await api(`/api/prises/${randomUUID()}`, { method: 'DELETE', token })).status, 404);
  assert.equal(
    (await api(`/api/prises/serie/${randomUUID()}`, { method: 'DELETE', token })).status,
    404,
  );
  assert.equal((await api('/api/prises/serie/invalide', { method: 'DELETE', token })).status, 400);
});

test('ERREUR-01: une erreur PostgreSQL inconnue ne fuit aucun detail SQL', async () => {
  resetMocks();
  const originalError = console.error;
  console.error = () => {};
  try {
    queryImpl = async () => {
      const error = new Error('relation "prises_secret" does not exist');
      error.code = '42P01';
      throw error;
    };
    const response = await api('/api/prises', { token: authToken('PATIENT') });
    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: 'Internal server error' });
  } finally {
    console.error = originalError;
  }
});

// ---------------------------------------------------------------------------
// Rappels automatiques (service + route cron interne)
// ---------------------------------------------------------------------------
function rowCandidat(overrides = {}) {
  return {
    id: randomUUID(),
    patient_id: randomUUID(),
    serie_id: randomUUID(),
    medicament_nom: 'Metformine',
    dosage: '500 mg',
    heure_prevue: new Date(Date.now() - 60_000),
    rappel_tentatives: 1,
    fcm_token: 'token-fcm-valide',
    ...overrides,
  };
}

test('RAPPEL-01: cree et envoie un rappel FCM haute priorite puis marque rappel_envoye_le', async () => {
  resetMocks();
  const sent = [];
  firebaseAdmin.setFcmTransportForTests(async (message) => {
    sent.push(message);
    return 'projects/dwaya/messages/1';
  });

  const candidat = rowCandidat();
  queryImpl = async (sql) => {
    if (sql.includes("SET statut = 'A_PRENDRE'")) {
      return { rows: [{ id: randomUUID() }], rowCount: 1 };
    }
    if (sql.includes('FOR UPDATE OF p SKIP LOCKED')) {
      assert.match(sql, /p\.rappel_actif = TRUE/);
      assert.match(sql, /p\.rappel_envoye_le IS NULL/);
      assert.match(sql, /p\.statut <> 'PRIS'/);
      assert.match(sql, /p\.rappel_tentatives < \$1/);
      assert.match(sql, /p\.heure_prevue >= NOW\(\) - \(\$2::int \* INTERVAL '1 minute'\)/);
      assert.match(sql, /p\.rappel_verrouille_le < NOW\(\) - \(\$3::int \* INTERVAL '1 minute'\)/);
      assert.match(sql, /u\.fcm_token IS NOT NULL/);
      assert.match(sql, /JOIN utilisateurs u ON u\.id = p\.patient_id/);
      return { rows: [candidat], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };

  const result = await rappelService.runRappelsDues();

  assert.equal(result.marqueesAPrendre, 1);
  assert.equal(result.candidats, 1);
  assert.equal(result.envoyes, 1);
  assert.equal(result.echecs, 0);
  assert.equal(result.notificationsDesactivees, false);
  assert.equal(sent.length, 1);

  const message = sent[0];
  assert.equal(message.token, 'token-fcm-valide');
  assert.equal(message.android.priority, 'high');
  assert.equal(message.android.notification.channelId, 'dwaya_rappels');
  assert.equal(message.android.notification.priority, 'high');
  assert.equal(message.data.type, 'RAPPEL_PRISE');
  assert.equal(message.data.priseId, candidat.id);
  assert.equal(message.data.serieId, candidat.serie_id);
  assert.equal(message.data.medicamentNom, 'Metformine');
  assert.equal(message.data.dosage, '500 mg');
  assert.match(message.notification.title, /Rappel/);

  const reservation = executedQueries.find((q) => q.sql.includes('FOR UPDATE OF p SKIP LOCKED'));
  assert.deepEqual(reservation.params, [3, 30, 5, 50]);

  const marked = executedQueries.find((q) => q.sql.includes('rappel_envoye_le = NOW()'));
  assert.ok(marked);
  assert.deepEqual(marked.params, [candidat.id]);
  assert.match(marked.sql, /rappel_verrouille_le = NULL/);
});

test('RAPPEL-02: prevention des doublons — un second cycle ne renvoie rien', async () => {
  resetMocks();
  let sends = 0;
  let reservationCount = 0;
  firebaseAdmin.setFcmTransportForTests(async () => {
    sends += 1;
    return 'ok';
  });

  queryImpl = async (sql) => {
    if (sql.includes("SET statut = 'A_PRENDRE'")) {
      return { rows: [], rowCount: 0 };
    }
    if (sql.includes('FOR UPDATE OF p SKIP LOCKED')) {
      reservationCount += 1;
      return { rows: [], rowCount: 0 };
    }
    return { rows: [], rowCount: 0 };
  };

  const first = await rappelService.runRappelsDues();
  const second = await rappelService.runRappelsDues();
  assert.equal(first.envoyes, 0);
  assert.equal(second.envoyes, 0);
  assert.equal(sends, 0);
  assert.equal(reservationCount, 2);
});

test('RAPPEL-03: un token FCM invalide est nettoye et la prise n est pas marquee envoyee', async () => {
  resetMocks();
  const candidat = rowCandidat({ fcm_token: 'token-perime' });
  firebaseAdmin.setFcmTransportForTests(async () => {
    const error = new Error('Requested entity was not found');
    error.code = 'messaging/registration-token-not-registered';
    throw error;
  });

  queryImpl = async (sql) => {
    if (sql.includes("SET statut = 'A_PRENDRE'")) {
      return { rows: [], rowCount: 0 };
    }
    if (sql.includes('FOR UPDATE OF p SKIP LOCKED')) {
      return { rows: [candidat], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };

  const result = await rappelService.runRappelsDues();
  assert.equal(result.tokensInvalides, 1);
  assert.equal(result.envoyes, 0);

  const cleanup = executedQueries.find((q) =>
    q.sql.startsWith('UPDATE utilisateurs SET fcm_token = NULL'),
  );
  assert.ok(cleanup);
  assert.deepEqual(cleanup.params, [candidat.patient_id, 'token-perime']);

  const marked = executedQueries.find((q) => q.sql.includes('rappel_envoye_le = NOW()'));
  assert.equal(marked, undefined);
});

test('RAPPEL-04: une erreur d envoi libere le verrou sans marquer la prise envoyee', async () => {
  resetMocks();
  const candidat = rowCandidat();
  let attempts = 0;
  firebaseAdmin.setFcmTransportForTests(async () => {
    attempts += 1;
    const error = new Error('Service unavailable');
    error.code = 'app/internal-error';
    throw error;
  });

  queryImpl = async (sql) => {
    if (sql.includes('FOR UPDATE OF p SKIP LOCKED')) {
      return { rows: [candidat], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };

  const result = await rappelService.runRappelsDues();
  assert.equal(result.echecs, 1);
  assert.equal(result.envoyes, 0);
  assert.equal(attempts, 1);

  const releases = executedQueries.filter((q) =>
    q.sql.startsWith('UPDATE prises SET rappel_verrouille_le = NULL WHERE id = $1'),
  );
  assert.equal(releases.length, 1);
  assert.deepEqual(releases[0].params, [candidat.id]);
});

test('RAPPEL-05: aucun traitement concurrent simultane dans le processus', async () => {
  resetMocks();
  let releaseSend;
  const sendBlocked = new Promise((resolve) => {
    releaseSend = resolve;
  });
  let sendStarted;
  const started = new Promise((resolve) => {
    sendStarted = resolve;
  });

  firebaseAdmin.setFcmTransportForTests(async () => {
    sendStarted();
    await sendBlocked;
    return 'ok';
  });

  queryImpl = async (sql) => {
    if (sql.includes('FOR UPDATE OF p SKIP LOCKED')) {
      return { rows: [rowCandidat()], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };

  const first = rappelService.runRappelsDues();
  await started;
  const second = await rappelService.runRappelsDues();
  assert.equal(second.dejaEnCours, true);
  assert.equal(second.envoyes, 0);
  releaseSend();
  const firstResult = await first;
  assert.equal(firstResult.envoyes, 1);
});

test('RAPPEL-06: sans Firebase configure, le traitement passe A_PRENDRE sans envoyer', async () => {
  resetMocks();
  firebaseAdmin.resetFirebaseAdminForTests();
  let sent = 0;
  // Reset retire aussi tout transport de test : on verifie l'etat desactive.
  queryImpl = async (sql) => {
    if (sql.includes("SET statut = 'A_PRENDRE'")) {
      return { rows: [{ id: randomUUID() }], rowCount: 5 };
    }
    if (sql.includes('FOR UPDATE OF p SKIP LOCKED')) {
      sent += 1;
      return { rows: [rowCandidat()], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };

  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(firebaseAdmin.isFcmEnabled(), false);
    const result = await rappelService.runRappelsDues();
    assert.equal(result.notificationsDesactivees, true);
    assert.equal(result.marqueesAPrendre, 5);
    assert.equal(result.envoyes, 0);
    assert.equal(result.candidats, 0);
    assert.equal(sent, 0);
    assert.ok(result.raisonDesactivation);
  } finally {
    console.warn = originalWarn;
  }
});

test('CRON-01: la route interne exige CRON_SECRET', async () => {
  resetMocks();
  const previous = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    const closed = await api('/api/internal/cron/rappels', { method: 'POST' });
    assert.equal(closed.status, 503);

    process.env.CRON_SECRET = 'secret-de-test-cron';
    const missing = await api('/api/internal/cron/rappels', { method: 'POST' });
    assert.equal(missing.status, 401);

    const wrong = await api('/api/internal/cron/rappels', {
      method: 'POST',
      headers: { 'x-cron-secret': 'mauvais-secret' },
    });
    assert.equal(wrong.status, 401);

    const bearerWrong = await api('/api/internal/cron/rappels', {
      method: 'POST',
      headers: { Authorization: 'Bearer mauvais-secret' },
    });
    assert.equal(bearerWrong.status, 401);
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});

test('CRON-02: un secret valide declenche le traitement et renvoie le bilan', async () => {
  resetMocks();
  const previous = process.env.CRON_SECRET;
  process.env.CRON_SECRET = 'secret-de-test-cron';
  firebaseAdmin.setFcmTransportForTests(async () => 'ok');

  queryImpl = async (sql) => {
    if (sql.includes("SET statut = 'A_PRENDRE'")) {
      return { rows: [], rowCount: 3 };
    }
    if (sql.includes('FOR UPDATE OF p SKIP LOCKED')) {
      return { rows: [rowCandidat()], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };

  try {
    const response = await api('/api/internal/cron/rappels', {
      method: 'POST',
      headers: { 'x-cron-secret': 'secret-de-test-cron' },
    });
    assert.equal(response.status, 200);
    assert.equal(response.body.marqueesAPrendre, 3);
    assert.equal(response.body.envoyes, 1);
    assert.equal(response.body.dejaEnCours, false);
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});

test('RAPPEL-07: le jeton utilise provient uniquement du patient proprietaire de la prise', async () => {
  resetMocks();
  const patientA = randomUUID();
  const patientB = randomUUID();
  const sent = [];
  firebaseAdmin.setFcmTransportForTests(async (message) => {
    sent.push(message);
    return 'ok';
  });

  const candidats = [
    rowCandidat({ patient_id: patientA, fcm_token: 'token-patient-a' }),
    rowCandidat({ patient_id: patientB, fcm_token: 'token-patient-b' }),
  ];

  queryImpl = async (sql) => {
    if (sql.includes('FOR UPDATE OF p SKIP LOCKED')) {
      // La jointure SQL garantit u.id = p.patient_id.
      assert.match(sql, /u\.id = p\.patient_id/);
      return { rows: candidats, rowCount: 2 };
    }
    return { rows: [], rowCount: 0 };
  };

  const result = await rappelService.runRappelsDues();
  assert.equal(result.envoyes, 2);
  assert.deepEqual(
    sent.map((m) => m.token).sort(),
    ['token-patient-a', 'token-patient-b'],
  );
  assert.equal(sent[0].data.priseId, candidats[0].id);
  assert.equal(sent[1].data.priseId, candidats[1].id);
});

test('RAPPEL-08: le planificateur interne ne cree qu un seul minuteur', () => {
  const previous = process.env.RAPPEL_SCHEDULER_ENABLED;
  const previousInterval = process.env.RAPPEL_SCHEDULER_INTERVAL_MS;
  process.env.RAPPEL_SCHEDULER_ENABLED = 'false';
  try {
    const scheduler = require('../dist/services/rappelScheduler.js');
    scheduler.stopRappelScheduler();
    assert.equal(scheduler.startRappelScheduler(), false);
    assert.equal(scheduler.isRappelSchedulerRunning(), false);

    delete process.env.RAPPEL_SCHEDULER_ENABLED;
    process.env.RAPPEL_SCHEDULER_INTERVAL_MS = '60000';
    assert.equal(scheduler.startRappelScheduler(), true);
    assert.equal(scheduler.startRappelScheduler(), false);
    assert.equal(scheduler.isRappelSchedulerRunning(), true);
    scheduler.stopRappelScheduler();
    assert.equal(scheduler.isRappelSchedulerRunning(), false);
  } finally {
    if (previous === undefined) delete process.env.RAPPEL_SCHEDULER_ENABLED;
    else process.env.RAPPEL_SCHEDULER_ENABLED = previous;
    if (previousInterval === undefined) delete process.env.RAPPEL_SCHEDULER_INTERVAL_MS;
    else process.env.RAPPEL_SCHEDULER_INTERVAL_MS = previousInterval;
  }
});
