// Rodar: node --test testes/
import test from 'node:test';
import assert from 'node:assert/strict';
import { alturaDoPredio, janelasAcesas, terreno, montarPredios, linkSeguro, lerUsuario, haQuantoTempo } from '../js/regras.js';

const HOJE = new Date('2026-12-22T12:00:00Z');
const repo = (extra) => ({ name: 'x', description: null, language: null, size: 10, stargazers_count: 0, fork: false, pushed_at: '2026-12-20T00:00:00Z', html_url: 'https://github.com/a/x', homepage: null, ...extra });

test('projeto vazio ainda vira um prédio, e o gigante tem teto', () => {
  assert.equal(alturaDoPredio(0), 2);
  assert.equal(alturaDoPredio(1e12), 26);
  assert.ok(alturaDoPredio(1000) > alturaDoPredio(100));
});
test('quanto mais antigo, menos janelas acesas', () => {
  const v = ['2026-12-20', '2026-11-20', '2026-09-20', '2026-03-01', '2020-01-01'].map((d) => janelasAcesas(d, HOJE));
  assert.deepEqual(v, [...v].sort((a, b) => b - a));
  assert.equal(new Set(v).size, 5);
});
test('nenhum prédio divide terreno com outro', () => {
  const usados = new Set(Array.from({ length: 400 }, (_, i) => { const t = terreno(i); return `${t.x},${t.z}`; }));
  assert.equal(usados.size, 400);
});
test('os 9 primeiros ficam colados no centro', () => {
  for (let i = 0; i < 9; i++) { const t = terreno(i); assert.ok(Math.max(Math.abs(t.x), Math.abs(t.z)) <= 1); }
});
test('o maior projeto fica no centro', () => {
  const p = montarPredios([repo({ name: 'pequeno', size: 1 }), repo({ name: 'grande', size: 9000 })], HOJE);
  assert.equal(p[0].nome, 'grande');
  assert.deepEqual([p[0].x, p[0].z], [0, 0]);
});
test('link perigoso é recusado', () => {
  assert.equal(linkSeguro('javascript:alert(1)'), null);
  assert.equal(linkSeguro(''), null);
  assert.equal(linkSeguro('meusite.com'), 'https://meusite.com/');
});
test('aceita nome, @ e link do perfil', () => {
  for (const t of ['torvalds', '@torvalds', ' https://github.com/torvalds ', 'github.com/torvalds?tab=repositories']) assert.equal(lerUsuario(t), 'torvalds');
  for (const t of ['', 'com espaço', '../etc', '-abc', 'a'.repeat(40)]) assert.equal(lerUsuario(t), null);
});
test('datas em português', () => {
  assert.equal(haQuantoTempo('2026-12-22T01:00:00Z', HOJE), 'hoje');
  assert.equal(haQuantoTempo('2026-12-10T12:00:00Z', HOJE), 'há 12 dias');
  assert.equal(haQuantoTempo('2024-12-10T12:00:00Z', HOJE), 'há 2 anos');
});
