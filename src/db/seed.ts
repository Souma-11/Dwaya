import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { pool } from '../config/db';

const demoIds = {
  salma: '10000000-0000-4000-8000-000000000001',
  karim: '10000000-0000-4000-8000-000000000002',
  sami: '10000000-0000-4000-8000-000000000003',
  lien: '10000000-0000-4000-8000-000000000004',
};

const pharmacies = [
  {
    id: '20000000-0000-4000-8000-000000000001',
    nom: 'Pharmacie Centrale Ariana',
    adresse: 'Avenue Habib Bourguiba, Ariana, Tunisie',
    horaires: '08:00-20:00',
    latitude: 36.8625,
    longitude: 10.1956,
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    nom: 'Pharmacie Ennasr',
    adresse: 'Avenue Hedi Nouira, Ennasr 2, Ariana, Tunisie',
    horaires: '08:30-21:00',
    latitude: 36.8629,
    longitude: 10.1758,
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    nom: 'Pharmacie La Soukra',
    adresse: 'Route de La Soukra, Ariana, Tunisie',
    horaires: null,
    latitude: 36.8792,
    longitude: 10.2562,
  },
  {
    id: '20000000-0000-4000-8000-000000000004',
    nom: 'Pharmacie Raoued',
    adresse: 'Avenue de l Environnement, Raoued, Ariana, Tunisie',
    horaires: '09:00-19:00',
    latitude: 36.9021,
    longitude: 10.1907,
  },
];

const medications = [
  { id: '30000000-0000-4000-8000-000000000001', nom: 'Metformine', dci: 'Metformine', dosage: '500 mg', forme: 'comprimé' },
  { id: '30000000-0000-4000-8000-000000000002', nom: 'Amlodipine', dci: 'Amlodipine', dosage: '5 mg', forme: 'comprimé' },
  { id: '30000000-0000-4000-8000-000000000003', nom: 'Levothyrox', dci: 'Lévothyroxine', dosage: '50 µg', forme: 'comprimé' },
  { id: '30000000-0000-4000-8000-000000000004', nom: 'Doliprane', dci: 'Paracétamol', dosage: '1000 mg', forme: 'comprimé' },
  { id: '30000000-0000-4000-8000-000000000005', nom: 'Ventoline', dci: 'Salbutamol', dosage: '100 µg/dose', forme: 'inhalateur' },
  { id: '30000000-0000-4000-8000-000000000006', nom: 'Kardegic', dci: 'Acétylsalicylate de DL-lysine', dosage: '75 mg', forme: 'sachet' },
];

const stockStatuses = [
  ['DISPONIBLE', 'DISPONIBLE', 'DISPONIBLE', 'A_CONFIRMER', 'DISPONIBLE', 'DISPONIBLE'],
  ['DISPONIBLE', 'RUPTURE', 'DISPONIBLE', 'DISPONIBLE', 'A_CONFIRMER', 'DISPONIBLE'],
  ['A_CONFIRMER', 'DISPONIBLE', 'RUPTURE', 'DISPONIBLE', 'DISPONIBLE', 'A_CONFIRMER'],
  ['DISPONIBLE', 'DISPONIBLE', 'A_CONFIRMER', 'RUPTURE', 'DISPONIBLE', 'DISPONIBLE'],
] as const;

function localDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value('year'), month: value('month'), day: value('day') };
}

function localTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  let guess = targetUtc;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = formatter.formatToParts(new Date(guess));
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const representedUtc = Date.UTC(
      value('year'),
      value('month') - 1,
      value('day'),
      value('hour'),
      value('minute'),
    );
    guess += targetUtc - representedUtc;
  }

  return new Date(guess);
}

async function seed(): Promise<void> {
  const schema = await readFile(path.resolve(process.cwd(), 'src/db/schema.sql'), 'utf8');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(schema);

    for (const pharmacy of pharmacies) {
      await client.query(
        `INSERT INTO pharmacies (id, nom, adresse, horaires, latitude, longitude)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           nom = EXCLUDED.nom, adresse = EXCLUDED.adresse,
           horaires = EXCLUDED.horaires, latitude = EXCLUDED.latitude,
           longitude = EXCLUDED.longitude`,
        [pharmacy.id, pharmacy.nom, pharmacy.adresse, pharmacy.horaires, pharmacy.latitude, pharmacy.longitude],
      );
    }

    for (const medication of medications) {
      await client.query(
        `INSERT INTO medicaments (id, nom, dci, dosage, forme)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           nom = EXCLUDED.nom, dci = EXCLUDED.dci, dosage = EXCLUDED.dosage, forme = EXCLUDED.forme`,
        [medication.id, medication.nom, medication.dci, medication.dosage, medication.forme],
      );
    }

    const passwordHash = await bcrypt.hash('Password123!', 12);
    const users = [
      [demoIds.salma, 'Salma', 'salma@dwaya.tn', 'PATIENT', null],
      [demoIds.karim, 'Karim', 'karim@dwaya.tn', 'AIDANT', null],
      [demoIds.sami, 'Dr Sami', 'sami@dwaya.tn', 'PHARMACIEN', pharmacies[0].id],
    ] as const;

    for (const [id, nom, email, role, pharmacieId] of users) {
      await client.query(
        `INSERT INTO utilisateurs
           (id, nom, email, mot_de_passe_hash, role, consentement_rgpd, pharmacie_id)
         VALUES ($1, $2, $3, $4, $5, TRUE, $6)
         ON CONFLICT (email) DO UPDATE SET
           nom = EXCLUDED.nom, mot_de_passe_hash = EXCLUDED.mot_de_passe_hash,
           role = EXCLUDED.role, consentement_rgpd = TRUE,
           pharmacie_id = EXCLUDED.pharmacie_id`,
        [id, nom, email, passwordHash, role, pharmacieId],
      );
    }

    await client.query(
      `INSERT INTO liens_aidant (id, patient_id, aidant_id, statut, invite_par)
       VALUES ($1, $2, $3, 'ACCEPTE', $2)
       ON CONFLICT (aidant_id) DO UPDATE SET
         patient_id = EXCLUDED.patient_id, statut = EXCLUDED.statut,
         invite_par = EXCLUDED.invite_par`,
      [demoIds.lien, demoIds.salma, demoIds.karim],
    );

    for (let pharmacyIndex = 0; pharmacyIndex < pharmacies.length; pharmacyIndex += 1) {
      for (let medicationIndex = 0; medicationIndex < medications.length; medicationIndex += 1) {
        const hoursAgo = (pharmacyIndex + medicationIndex) % 3 === 0 ? 1 : 6 + ((pharmacyIndex + medicationIndex) % 4);
        await client.query(
          `INSERT INTO stocks (pharmacie_id, medicament_id, statut, verifie_le)
           VALUES ($1, $2, $3, NOW() - ($4::int * INTERVAL '1 hour'))
           ON CONFLICT (pharmacie_id, medicament_id) DO UPDATE SET
             statut = EXCLUDED.statut, verifie_le = EXCLUDED.verifie_le`,
          [
            pharmacies[pharmacyIndex].id,
            medications[medicationIndex].id,
            stockStatuses[pharmacyIndex][medicationIndex],
            hoursAgo,
          ],
        );
      }
    }

    await client.query('DELETE FROM prises WHERE patient_id = $1', [demoIds.salma]);
    const startDate = localDateParts(new Date(), 'Africa/Tunis');
    const schedule = [
      { serie: '40000000-0000-4000-8000-000000000001', nom: 'Levothyrox', dosage: '50 µg', times: [[6, 30]] },
      { serie: '40000000-0000-4000-8000-000000000002', nom: 'Metformine', dosage: '500 mg', times: [[8, 0], [20, 0]] },
      { serie: '40000000-0000-4000-8000-000000000003', nom: 'Amlodipine', dosage: '5 mg', times: [[9, 0]] },
      { serie: '40000000-0000-4000-8000-000000000004', nom: 'Kardegic', dosage: '75 mg', times: [[12, 0]] },
    ];

    for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
      const date = new Date(Date.UTC(startDate.year, startDate.month - 1, startDate.day + dayOffset));
      const year = date.getUTCFullYear();
      const month = date.getUTCMonth() + 1;
      const day = date.getUTCDate();
      for (const medicine of schedule) {
        for (const [hour, minute] of medicine.times) {
          await client.query(
            `INSERT INTO prises
               (id, patient_id, serie_id, medicament_nom, dosage, heure_prevue)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              randomUUID(),
              demoIds.salma,
              medicine.serie,
              medicine.nom,
              medicine.dosage,
              localTimeToUtc(year, month, day, hour, minute, 'Africa/Tunis'),
            ],
          );
        }
      }
    }

    await client.query('COMMIT');
    console.log('Database schema and Dwaya demo data seeded successfully.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

void seed().catch((error: unknown) => {
  console.error('Database seeding failed:', error);
  process.exitCode = 1;
});
