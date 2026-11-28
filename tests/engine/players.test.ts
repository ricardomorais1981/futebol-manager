import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTRIBUTE_LABELS_PT, computeProfessionalism, createDemoClubs, MENTAL_KEYS, PHYSICAL_KEYS, TECHNICAL_KEYS } from '../../src/game-engine/index';

test('57 atributos: 24 técnicos, 16 físicos, 17 mentais, todos com rótulo PT', () => {
  assert.equal(TECHNICAL_KEYS.length, 24);
  assert.equal(PHYSICAL_KEYS.length, 16);
  assert.equal(MENTAL_KEYS.length, 17);
  const all = [...TECHNICAL_KEYS, ...PHYSICAL_KEYS, ...MENTAL_KEYS];
  assert.equal(new Set(all).size, 57);
  assert.equal(Object.keys(ATTRIBUTE_LABELS_PT).length, 57);
});

test('dois clubes com 22+ jogadores, atributos 1–100, antropometria plausível', () => {
  const clubs = createDemoClubs();
  assert.equal(clubs.length, 2);
  assert.notEqual(clubs[0].id, clubs[1].id);
  for (const club of clubs) {
    assert.ok(club.squad.length >= 22);
    assert.equal(new Set(club.squad.map((p) => p.id)).size, club.squad.length);
    assert.equal(new Set(club.squad.map((p) => p.shirtNumber)).size, club.squad.length);
    for (const p of club.squad) {
      const groups = [p.attributes.technical, p.attributes.physical, p.attributes.mental];
      const values = groups.flatMap((g) => Object.values(g));
      assert.equal(values.length, 57);
      for (const v of values) assert.ok(Number.isInteger(v) && v >= 1 && v <= 100, `${p.name}: ${v}`);
      const a = p.anthropometrics;
      assert.ok(a.heightCm >= 160 && a.heightCm <= 210);
      assert.ok(a.weightKg >= 50 && a.weightKg <= 110);
      assert.ok(a.bodyFatPercent > 3 && a.bodyFatPercent < 20);
      assert.ok(a.muscleMassKg > 20 && a.muscleMassKg < a.weightKg);
      assert.ok(p.name.split(' ').length >= 2);
    }
  }
});

test('geração determinística: mesma semente → mesmos dados; semente diferente → dados diferentes', () => {
  assert.deepEqual(createDemoClubs(7), createDemoClubs(7));
  assert.notDeepEqual(createDemoClubs(7), createDemoClubs(8));
});

test('Profissionalismo = média de Determinação, Disciplina tática, Consistência, Adaptação e Tomada de decisão', () => {
  const p = createDemoClubs()[0].squad[0];
  const m = p.attributes.mental;
  const expected = Math.round((m.determination + m.tacticalDiscipline + m.consistency + m.adaptability + m.decisionMaking) / 5);
  assert.equal(p.professionalism, expected);
  const fake = structuredClone(p.attributes);
  for (const k of MENTAL_KEYS) fake.mental[k] = 100;
  fake.mental.determination = 1; fake.mental.tacticalDiscipline = 1; fake.mental.consistency = 1;
  fake.mental.adaptability = 1; fake.mental.decisionMaking = 1;
  assert.equal(computeProfessionalism(fake), 1); // só os 5 atributos contam
});
