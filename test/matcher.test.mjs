import test from 'node:test';
import assert from 'node:assert/strict';
import { matchAssetsToStoryboard } from '../src/editor/matcher.mjs';

const asset = {
  id: 'first', role: 'visual', kind: 'video', duration: 12,
  orientation: 'portrait', tags: ['Travel'], filename: 'CITY.mp4',
  subjectProfile: { shotSize: 'medium', recommendedRoles: [] }
};

test('equal scores keep input order and reuse penalties are applied per scene', () => {
  const scenes = [1, 2, 3].map((id) => ({ id, estimatedDurationSec: 3 }));
  const assets = [asset, { ...asset, id: 'second' }];
  const { assignments } = matchAssetsToStoryboard({ scenes }, { assets });
  assert.deepEqual(assignments.map((a) => [a.assetId, a.matchScore, a.inSec, a.outSec]), [
    ['first', 38, 0, 3],
    ['second', 38, 0, 3],
    ['first', 10, 3, 6]
  ]);
});

test('mixed-case tags and filename fallback score each term without changing input', () => {
  const scenes = [{
    id: 1, estimatedDurationSec: 3, visualKeywords: ['TRAVEL', 'City'], highlightWords: ['travel']
  }];
  const assets = [{ ...asset, id: 'other', tags: [], filename: 'other.mp4' }, asset];
  const original = structuredClone({ scenes, assets });
  const { assignments: [match] } = matchAssetsToStoryboard({ scenes }, { assets });
  assert.equal(match.assetId, 'first');
  assert.equal(match.matchScore, 38 + 22 + 13 + 22);
  assert.deepEqual({ scenes, assets }, original);
});
