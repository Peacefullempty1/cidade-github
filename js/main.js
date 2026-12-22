// A TELA: liga a busca, a lista, os detalhes e a cidade
import { buscarPessoa, ErroDaCidade } from './github.js';
import { montarPredios, lerUsuario, haQuantoTempo, tamanhoLegivel, COR_SEM_LINGUAGEM } from './regras.js';
import { Cidade } from './cidade.js';

const $ = (id) => document.getElementById(id);
const PRIMEIRA_CIDADE = 'Peacefullempty1';
let pessoa = null, predios = [], escolhido = -1, passando = -1, pedido = 0;

let cidade;
try { cidade = new Cidade($('cena'), { aoEscolher: escolher, aoPassar: (i) => { passando = i; } }); }
catch { document.body.classList.add('sem-3d'); avisar('Seu navegador não conseguiu abrir o 3D. A lista de projetos continua funcionando.'); }

function avisar(texto, tipo = 'erro') { const a = $('aviso'); a.textContent = texto; a.dataset.tipo = tipo; a.hidden = !texto; }

async function abrir(texto, guardarNaUrl = true) {
  const usuario = lerUsuario(texto);
  if (!usuario) { avisar('Escreva um usuário do GitHub, como "torvalds", ou cole o link do perfil.'); $('usuario').focus(); return; }
  const este = ++pedido; $('buscar').disabled = true; avisar('Construindo a cidade de ' + usuario + '...', 'carregando');
  try {
    const dados = await buscarPessoa(usuario); if (este !== pedido) return;       // a pessoa já buscou outra: ignora esta
    pessoa = dados; predios = montarPredios(dados.repositorios); escolher(-1, false); mostrar();
    cidade?.construir(predios); criarNomes();
    avisar(predios.length ? '' : `${pessoa.nome} ainda não tem projetos públicos. O primeiro repositório vira o primeiro prédio.`, 'vazio');
    if (guardarNaUrl) history.pushState(null, '', '?u=' + encodeURIComponent(pessoa.usuario));
    $('usuario').value = pessoa.usuario; $('usuario').blur();
  } catch (e) {
    if (este !== pedido) return;
    if (!(e instanceof ErroDaCidade)) console.error(e);
    avisar(e instanceof ErroDaCidade ? e.message : 'Algo deu errado ao construir a cidade. Tente de novo.');
  } finally { if (este === pedido) $('buscar').disabled = false; }
}

const plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
function linguagens() { const c = new Map(); predios.forEach((p) => { if (p.linguagem) c.set(p.linguagem, { cor: p.cor, n: (c.get(p.linguagem)?.n ?? 0) + 1 }); }); return [...c].sort((a, b) => b[1].n - a[1].n); }

function mostrar() {
  document.title = `A cidade de ${pessoa.nome} no GitHub`;
  $('nome').textContent = pessoa.nome; $('perfil').href = pessoa.link; $('perfil').textContent = '@' + pessoa.usuario;
  const estrelas = predios.reduce((s, p) => s + p.estrelas, 0);
  $('resumo').textContent = [pessoa.total > predios.length ? `${predios.length} projetos mais recentes, de ${pessoa.total}` : plural(predios.length, 'projeto', 'projetos'), estrelas ? plural(estrelas, 'estrela', 'estrelas') : ''].filter(Boolean).join(' · ');
  $('linguagens').replaceChildren(...linguagens().slice(0, 6).map(([nome, { cor, n }]) => el('li', { style: `--cor:${cor}` }, nome, el('span', {}, String(n)))));
  $('lista').replaceChildren(...predios.map((p, i) => el('li', {}, el('button', { type: 'button', style: `--cor:${p.cor}`, onclick: () => { escolher(i); if (innerWidth <= 1200) $('projetos').open = false; } }, el('b', {}, p.nome), el('span', {}, `${p.linguagem ?? 'sem código'} · ${haQuantoTempo(p.atualizado)}`)))));
  $('acoes').hidden = !predios.length; $('projetos').hidden = !predios.length; $('ficha').hidden = false;
}
// Cria elementos com texto puro: nada que vem do GitHub é interpretado como HTML
function el(tag, props, ...filhos) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k.startsWith('on') ? e[k] = v : e.setAttribute(k, v); e.append(...filhos); return e; }

function escolher(i, mover = true) {
  escolhido = i; const d = $('detalhe'); d.hidden = i < 0;
  document.querySelectorAll('#lista button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  if (i < 0) { if (mover) cidade?.verTudo(); return; }
  const p = predios[i]; d.style.setProperty('--cor', p.cor);
  $('d-nome').textContent = p.nome; $('d-descricao').textContent = p.descricao || 'Sem descrição no GitHub.'; $('d-descricao').classList.toggle('vazia', !p.descricao);
  $('d-linguagem').textContent = p.linguagem ?? 'nenhuma'; $('d-tamanho').textContent = tamanhoLegivel(p.tamanhoKB); $('d-atualizado').textContent = haQuantoTempo(p.atualizado); $('d-estrelas').textContent = p.estrelas.toLocaleString('pt-BR');
  $('d-codigo').href = p.codigo; $('d-site').hidden = !p.site; if (p.site) $('d-site').href = p.site;
  if (mover) cidade?.focar(i);
}

/* nomes em cima dos prédios: os maiores têm prioridade e nenhum cobre o outro */
let nomes = [];
function criarNomes() { nomes = predios.map((p) => { const e = el('span', { style: `--cor:${p.cor}` }, p.nome); return e; }); $('nomes').replaceChildren(...nomes); nomes.forEach((e) => { e._l = e.offsetWidth; }); }
if (cidade) cidade.aoDesenhar = () => {
  const ocupado = [], limite = innerWidth < 760 ? 5 : 14; let n = 0;
  const ordem = [...nomes.keys()].sort((a, b) => (b === escolhido || b === passando) - (a === escolhido || a === passando) || a - b);
  for (const i of ordem) {
    const e = nomes[i], t = cidade.naTela(i), forte = i === escolhido || i === passando, r = [t.x - e._l / 2 - 6, t.y - 30, t.x + e._l / 2 + 6, t.y];
    const cabe = t.visivel && (forte || (escolhido < 0 && n < limite)) && !ocupado.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]);
    e.classList.toggle('ver', cabe); e.classList.toggle('forte', forte); if (cabe) { n++; ocupado.push(r); e.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) translate(-50%, -100%)`; }
  }
};

function baixarImagem() {
  const c = cidade.fotografar(), g = c.getContext('2d'), L = c.width, A = c.height; const F = (p, t) => { g.font = `${p} ${t}px "Inter Tight", sans-serif`; g.letterSpacing = -t * 0.025 + 'px'; };
  const s = g.createLinearGradient(0, 0, 0, 420); s.addColorStop(0, '#080d18f0'); s.addColorStop(1, '#080d1800'); g.fillStyle = s; g.fillRect(0, 0, L, 420);
  g.fillStyle = '#aebbd2'; F(500, 38); g.fillText('A cidade de', 64, 104); let t = 104; g.fillStyle = '#f4f7fd'; do { F(700, t); t -= 4; } while (g.measureText(pessoa.nome).width > L - 128 && t > 40); g.fillText(pessoa.nome, 64, 204);
  g.fillStyle = '#aebbd2'; F(500, 34); g.fillText(`${$('resumo').textContent} no GitHub`, 64, 262);
  const b = g.createLinearGradient(0, A - 220, 0, A); b.addColorStop(0, '#080d1800'); b.addColorStop(1, '#080d18f5'); g.fillStyle = b; g.fillRect(0, A - 220, L, 220);
  let x = 64; F(600, 32); for (const [nome, { cor }] of linguagens().slice(0, 5)) { const w = g.measureText(nome).width; if (x + w + 40 > L - 64) break; g.fillStyle = cor; g.beginPath(); g.arc(x + 10, A - 75, 10, 0, 7); g.fill(); g.fillStyle = '#f4f7fd'; g.fillText(nome, x + 32, A - 64); x += w + 74; }
  c.toBlob((blob) => { const a = el('a', { href: URL.createObjectURL(blob), download: `cidade-${pessoa.usuario}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png'); return c;
}
window.fotoDaCidade = baixarImagem;

$('formulario').addEventListener('submit', (e) => { e.preventDefault(); abrir($('usuario').value); });
$('foto').addEventListener('click', () => { document.fonts.ready.then(baixarImagem); });
$('copiar').addEventListener('click', async (e) => { const b = e.currentTarget, link = `${location.origin}${location.pathname}?u=${pessoa.usuario}`; try { await navigator.clipboard.writeText(link); b.textContent = 'Link copiado'; } catch { prompt('Copie o link:', link); } setTimeout(() => { b.textContent = 'Copiar link'; }, 2000); });
$('fechar').addEventListener('click', () => escolher(-1));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && escolhido >= 0) escolher(-1); });
addEventListener('popstate', () => abrir(new URLSearchParams(location.search).get('u') || PRIMEIRA_CIDADE, false));

if (innerWidth <= 1200) $('projetos').open = false;
abrir(new URLSearchParams(location.search).get('u') || PRIMEIRA_CIDADE, false);
