import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiManagerInit, aiManagerReview, aiTacticReaction, aiTeamSetup, createDemoClubs, createMatch, step, protectingLead, passSuccessEstimate, PROTECT_LEAD_PARAMS, evaluatePassOptions } from '../../src/game-engine/index';

function base(seed = 5) {
  const [h, a] = createDemoClubs(2026);
  return { h, a, s: createMatch(h, a, { seed, autoPlay: true, homeSetup: aiTeamSetup(h), awaySetup: aiTeamSetup(a) }) };
}

test('IA protege a vantagem (01/01): só o lado da IA, e só ganhando', () => {
  const { h, s } = base();
  let st = { ...step(s, 60), score: { home: 1, away: 0 } };
  assert.equal(protectingLead(st, 'home'), false); // lado ainda não marcado como IA
  const r = aiManagerReview(st, 'home', h, aiManagerInit(st, 'home'));
  assert.equal(r.state.aiSides?.home, true);
  assert.equal(protectingLead(r.state, 'home'), true);
  assert.equal(protectingLead(r.state, 'away'), false);
  assert.equal(protectingLead({ ...r.state, score: { home: 1, away: 1 } }, 'home'), false);
  assert.equal(protectingLead({ ...r.state, score: { home: 0, away: 1 } }, 'home'), false);
});

test('IA protege a vantagem: ganhando → reação tática "protectingLead" (menos vertical, menos chutes)', () => {
  const { h, s } = base();
  let st = { ...step(s, 1000), score: { home: 1, away: 0 } };
  const mem = aiManagerInit(st, 'home');
  assert.equal(aiTacticReaction(st, 'home', mem), 'protectingLead');
  const before = mem.initial;
  const r = aiManagerReview(st, 'home', h, { ...mem, nextReviewT: 0 });
  const after = r.state.homeSetup.instructions!;
  assert.ok(after.withBall.attackVerticality <= before.withBall.attackVerticality);
  assert.ok(after.withBall.shotFrequency <= before.withBall.shotFrequency);
});

test('IA protege a vantagem: passes ganham estimativa de acerto e o filtro usa 70%', () => {
  const { s } = base();
  const st = step(s, 120);
  const carrier = st.players.find((p) => p.playerId === st.ball.carrierId) ?? st.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
  for (const o of evaluatePassOptions(st, carrier)) assert.ok(o.success! >= 0 && o.success! <= 1);
  const passer = st.roster[carrier.playerId]!;
  assert.ok(passSuccessEstimate('short', 3, 6, passer) >= PROTECT_LEAD_PARAMS.minSuccess);
  assert.ok(passSuccessEstimate('short', 0.3, 1, passer) < PROTECT_LEAD_PARAMS.minSuccess);
  assert.ok(passSuccessEstimate('launch', 3, 6, passer) < PROTECT_LEAD_PARAMS.minSuccess);
});
