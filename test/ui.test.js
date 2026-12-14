import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { makeRepo } from './fw.js';

describe('the ui extension', () => {
  let repo;
  beforeEach(() => {
    repo = makeRepo();
  });
  afterEach(() => repo.cleanup());

  it('adds Start, Drive and Stop to REFERENCES.md, once', () => {
    const r = repo.fw(['ext', 'add', 'ui']);
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /^Turned on the ui extension 1\.0\.0[\s\S]*Added Start, Drive and Stop to docs\/features\/REFERENCES\.md/);
    const refs = repo.read('docs/features/REFERENCES.md');
    assert.match(refs, /## Exercise[\s\S]*## Start[\s\S]*## Drive[\s\S]*## Stop[\s\S]*## Limits/);
    repo.fw(['ext', 'remove', 'ui']);
    const again = repo.fw(['ext', 'add', 'ui']);
    assert.match(again.out, /has its Drive section already: fill it with the ui skill/);
    assert.equal(repo.read('docs/features/REFERENCES.md'), refs);
  });

  it('adds its notes for the skills and the evaluator', () => {
    repo.fw(['ext', 'add', 'ui']);
    assert.match(repo.fw(['notes', 'evaluator']).out, /^## The ui extension\n\nThe product has screens\./);
    for (const name of ['setup', 'spec', 'spec-reviewer']) assert.match(repo.fw(['notes', name]).out, /^## The ui extension\n\n/, name);
    assert.equal(repo.fw(['notes', 'implement']).out, 'No extension this project uses adds to implement.\n');
  });
});
