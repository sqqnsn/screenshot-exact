import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewRunwaySlides } from './slide-review.mjs';

const url = 'https://www.vogue.com/fashion-shows/spring-2012-ready-to-wear/d-g';
const gallery = url + '/slideshow/collection';
const ids = Array.from({ length: 25 }, (_, i) => 'photo-' + i + '/frame.jpg');
function fixture() {
  const opened = [];
  return {
    opened,
    async open(target) { assert.equal(target, url); },
    async viewAll() { return 'runway-view-all-button'; },
    async accessRestricted() { return false; },
    async read() { assert.fail('The label pass must never walk the grid'); },
    async inspectLook(_, id) {
      opened.push(id);
      return { sourceUrl: gallery + '#' + opened.length, model: 'Model ' + id, credit: 'Studio' };
    },
  };
}

test('an interrupted slide review keeps exact earlier labels, with no inferred look numbers', async () => {
  const port = fixture();
  port.accessRestricted = async () => port.opened.length >= 14;
  const first = await reviewRunwaySlides(port, url, ids);
  assert.equal(first.stop, 'access-restricted');
  assert.deepEqual(port.opened, ids.slice(0, 14));
  assert.deepEqual(first.slideLabels.map(d => d.id), ids.slice(0, 13));
  assert.ok(first.slideLabels.every(d => d.lookNumber == null && d.model === 'Model ' + d.id));
  assert.equal(first.images, undefined);
  const resume = fixture();
  const second = await reviewRunwaySlides(resume, url, ids.slice(13));
  assert.deepEqual(resume.opened, ids.slice(13));
  assert.equal(second.slideLabels.length, 12);
});

test('a failed click or a different gallery cannot replace prior evidence', async () => {
  const port = fixture();
  port.inspectLook = async (_, id) => {
    if (id === ids[0]) return { sourceUrl: gallery, lookNumber: 8 };
    if (id === ids[1]) return { sourceUrl: gallery.replace('collection', 'backstage'), lookNumber: 9 };
    throw Error('test interruption');
  };
  const result = await reviewRunwaySlides(port, url, ids);
  assert.equal(result.stop, 'unavailable');
  assert.deepEqual(result.slideLabels.map(item => item.id), [ids[0]]);
});

test('a screen at the start stops only the slide review and a deadline spends no clicks', async () => {
  const port = fixture();
  port.accessRestricted = async () => true;
  assert.equal((await reviewRunwaySlides(port, url, ids)).stop, 'access-restricted');
  assert.deepEqual(port.opened, []);
  assert.equal((await reviewRunwaySlides(fixture(), url, ids, 0)).stop, 'deadline');
});
