// CONVERSA COM O GITHUB
// A API pública permite 60 consultas por hora para cada visitante. Cada cidade gasta 2,
// então guardo a resposta por 1 hora no navegador para não repetir consulta à toa.

const UMA_HORA = 60 * 60 * 1000;

export class ErroDaCidade extends Error {
  constructor(tipo, mensagem) { super(mensagem); this.tipo = tipo; }
}

async function consultar(caminho) {
  let resposta;
  try {
    resposta = await fetch('https://api.github.com' + caminho, { headers: { Accept: 'application/vnd.github+json' } });
  } catch {
    throw new ErroDaCidade('rede', 'Não consegui falar com o GitHub. Confira sua internet e tente de novo.');
  }
  if (resposta.status === 404) throw new ErroDaCidade('nao-existe', 'Esse usuário não existe no GitHub. Confira se escreveu certo.');
  if (resposta.status === 403 || resposta.status === 429) {
    const volta = Number(resposta.headers.get('x-ratelimit-reset')) * 1000;
    const hora = volta ? new Date(volta).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null;
    throw new ErroDaCidade('limite', `O GitHub limita as consultas por hora, e você chegou ao limite.${hora ? ` Volte às ${hora}.` : ' Tente mais tarde.'}`);
  }
  if (!resposta.ok) throw new ErroDaCidade('github', 'O GitHub respondeu com um erro. Tente de novo em alguns minutos.');
  return resposta.json();
}

export async function buscarPessoa(usuario) {
  const chave = 'cidade:' + usuario.toLowerCase();
  try {
    const guardado = JSON.parse(localStorage.getItem(chave));
    if (guardado && Date.now() - guardado.quando < UMA_HORA) return guardado.dados;
  } catch { /* guardado corrompido: busca de novo */ }

  const [perfil, repositorios] = await Promise.all([
    consultar(`/users/${usuario}`),
    consultar(`/users/${usuario}/repos?per_page=100&sort=pushed`),
  ]);
  const campos = ['name', 'description', 'language', 'size', 'stargazers_count', 'fork', 'pushed_at', 'html_url', 'homepage'];
  const dados = {
    usuario: perfil.login, nome: perfil.name || perfil.login, total: perfil.public_repos, link: perfil.html_url,
    repositorios: repositorios.map((r) => Object.fromEntries(campos.map((c) => [c, r[c]]))),
  };
  try { localStorage.setItem(chave, JSON.stringify({ quando: Date.now(), dados })); } catch { /* sem espaço: segue sem guardar */ }
  return dados;
}
