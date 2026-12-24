import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  levenshteinDistance,
  correctSpellingToken,
  filterAndCorrectCatalog,
  CatalogItem,
} from './catalogSearch.ts';

const SAMPLE: CatalogItem[] = [
  {
    id: 'b1',
    title: 'Rani Bridal Maggam Blouse',
    category: 'Blouses',
    size: 'XS, S, M, L, XL',
    color: 'Pink',
    brand: 'Shravani Couture',
    fabric: 'Silk',
    priceINR: 2800,
    mediaUrl: '/assets/aistudio/blouse_1__a7476e35.jpg',
    mediaType: 'image',
    description: 'Handcrafted maggam work blouse.',
  },
  {
    id: 'f1',
    title: 'Emerald Pleated Party Frock',
    category: 'Frocks',
    size: 'S, M, L',
    color: 'Green',
    brand: 'Shravani Festive',
    fabric: 'Organza',
    priceINR: 3400,
    mediaUrl: '/assets/aistudio/frock_1__06fae18a.jpg',
    mediaType: 'image',
    description: 'Flared festive organza frock.',
  },
  {
    id: 'l1',
    title: 'Royal Gold Lehenga Blouse',
    category: 'Lehenga Blouses',
    size: 'M, L, XL, Custom',
    color: 'Gold',
    brand: 'Shravani Bridal',
    fabric: 'Brocade',
    priceINR: 4200,
    mediaUrl: '/assets/aistudio/lehenga-blouse_1__a1a4d23f.jpg',
    mediaType: 'image',
    description: 'Bridal lehenga choli with zari detailing.',
  },
];

describe('catalogSearch', () => {
  it('computes accurate Levenshtein distance', () => {
    assert.equal(levenshteinDistance('frok', 'frock'), 1);
    assert.equal(levenshteinDistance('blus', 'blouse'), 2);
    assert.equal(levenshteinDistance('silk', 'silk'), 0);
  });

  it('auto-corrects common tailoring typos', () => {
    assert.equal(correctSpellingToken('frok').corrected, 'frock');
    assert.equal(correctSpellingToken('lehanga').corrected, 'lehenga');
    assert.equal(correctSpellingToken('bridle').corrected, 'bridal');
    assert.equal(correctSpellingToken('embrodery').corrected, 'embroidery');
  });

  it('finds misspelled items and returns correctedQuery suggestion', () => {
    const res = filterAndCorrectCatalog(SAMPLE, {
      query: 'frok',
      category: 'All',
      size: 'All',
      color: 'All',
      brand: 'All',
      fabric: 'All',
    });
    assert.equal(res.didAutoCorrect, true);
    assert.equal(res.correctedQuery, 'frock');
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].id, 'f1');
  });

  it('filters strictly by size, color, brand, and fabric', () => {
    const res = filterAndCorrectCatalog(SAMPLE, {
      query: '',
      category: 'All',
      size: 'XL',
      color: 'Gold',
      brand: 'Shravani Bridal',
      fabric: 'Brocade',
    });
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].id, 'l1');
  });
});
