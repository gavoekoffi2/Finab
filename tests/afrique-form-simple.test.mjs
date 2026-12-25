import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../public/finab-afrique/index.html', import.meta.url), 'utf8');
const js = await readFile(new URL('../public/finab-afrique/app.js', import.meta.url), 'utf8');
const admin = await readFile(new URL('../src/app/admin/dashboard/AfriqueCandidatures.tsx', import.meta.url), 'utf8');

test('le formulaire est ramené à quatre étapes', () => {
  assert.equal([...html.matchAll(/<fieldset data-step=/g)].length, 4);
  assert.match(html, /Quatre étapes pour présenter votre parcours/);
  assert.match(js, /SUR \$\{steps\.length\}/);
});

test('les champs sectoriels et les longues questions séparées ont disparu de la candidature publique', () => {
  for (const id of ['banks', 'insurance', 'microfinance', 'investors', 'opportunities', 'tools', 'linkedin', 'diplomas', 'skills', 'achievements', 'plan', 'results']) {
    assert.doesNotMatch(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /id="background"/);
  assert.match(html, /id="motivation"/);
  assert.match(html, /id="exploratory"/);
});

test('le sélecteur de CV est activé, facultatif, limité aux PDF et plafonné à 5 Mio', () => {
  const tag = html.match(/<input id="cv"[^>]*>/)?.[0] || '';
  assert.match(tag, /type="file"/);
  assert.match(tag, /accept="application\/pdf,\.pdf"/);
  assert.doesNotMatch(tag, /\bdisabled\b/);
  assert.match(html, /CV au format PDF <span>\(facultatif, 5 Mio maximum\)/);
  assert.match(js, /file\.size > 5 \* 1024 \* 1024/);
});

test('le formulaire envoie le fichier au stockage privé et expose le téléchargement uniquement dans l’admin', () => {
  assert.match(js, /\/api\/afrique\/recrutement\/cv\?submissionId=/);
  assert.match(js, /X-CV-Upload-Token/);
  assert.match(js, /X-CV-Token/);
  assert.match(admin, /\/api\/admin\/afrique-candidatures\/\$\{encodeURIComponent\(a\.submissionId\)\}\/cv/);
  assert.match(admin, /Télécharger le CV PDF/);
});
