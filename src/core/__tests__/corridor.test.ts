import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corridorPlacesNear, inCorridor, toCorridorRow, buildOverpassBboxQuery, PLACE_CATEGORIES, parseOverpass, type CorridorPlaces } from '../places.ts';

test('corridor places: instant lookup by distance from any point', () => {
  const center = { lat: 23.7385, lon: 90.3958 };
  const live = parseOverpass(
    {
      elements: [
        { type: 'node', id: 1, lat: 23.7372, lon: 90.3947, tags: { name: 'Bangladesh National Museum', tourism: 'museum' } },
        { type: 'node', id: 2, lat: 23.76, lon: 90.3958, tags: { name: 'Far Cafe', amenity: 'cafe' } },
      ],
    },
    center,
  );
  const c: CorridorPlaces = { generatedAt: 'x', bbox: [90.33, 23.7, 90.45, 23.9], categories: PLACE_CATEGORIES, items: live.map((p) => toCorridorRow(p, PLACE_CATEGORIES)) };
  assert.equal(corridorPlacesNear(c, center, 500).length, 1);
  const wide = corridorPlacesNear(c, center, 5000);
  assert.equal(wide.length, 2);
  assert.equal(wide[0].name, 'Bangladesh National Museum');
  assert.equal(wide[1].category, 'food');
  assert.ok(inCorridor(c, center, 1000));
  assert.equal(inCorridor(c, { lat: 23.95, lon: 90.4 }), false);
  assert.match(buildOverpassBboxQuery([90.33, 23.7, 90.38, 23.74]), /\(23\.7,90\.33,23\.74,90\.38\)/);
});
