// REGRAS DA CIDADE
// Só contas, sem 3D e sem internet. Por isso dá para testar cada uma sozinha.

const CORES = {
  JavaScript: '#f1e05a', TypeScript: '#4f9cf0', HTML: '#ff6a3d', CSS: '#a678e8', Python: '#5aa9e6', Java: '#e08a3a',
  'C#': '#5fd068', 'C++': '#f76c9b', C: '#9aa7b8', PHP: '#8f9be0', Ruby: '#e0475b', Go: '#39c5e0', Rust: '#e8a07a',
  Kotlin: '#b08cff', Swift: '#ff7a52', Dart: '#3fd0c9', Shell: '#9be25a', Vue: '#58c896', 'Jupyter Notebook': '#ff9440',
};
export const COR_SEM_LINGUAGEM = '#8fa3a0';
export const corDaLinguagem = (nome) => CORES[nome] ?? COR_SEM_LINGUAGEM;

// Projetos vão de 0 KB a vários GB. Com escala direta, um só taparia a cidade.
// O logaritmo aproxima os extremos: cada 10x de tamanho soma sempre a mesma altura.
export function alturaDoPredio(tamanhoKB) {
  return Math.min(26, 2 + 3.2 * Math.log10(1 + Math.max(0, tamanhoKB)));
}

// Quanto mais recente a última atividade, mais janelas acesas (0 a 1).
export function janelasAcesas(ultimaAtividade, agora = new Date()) {
  const dias = (agora - new Date(ultimaAtividade)) / 86400000;
  if (dias <= 14) return 0.85;
  if (dias <= 45) return 0.6;
  if (dias <= 120) return 0.36;
  if (dias <= 365) return 0.18;
  return 0.07;
}

// Posição de cada terreno, em espiral quadrada: 0 é o centro, depois os 8 em volta, e assim por diante.
export function terreno(indice) {
  if (indice === 0) return { x: 0, z: 0 };
  const anel = Math.ceil((Math.sqrt(indice + 1) - 1) / 2);
  const lado = anel * 2;
  const inicio = (lado - 1) ** 2;
  const passo = indice - inicio;
  const trecho = Math.floor(passo / lado);
  const resto = passo % lado;
  if (trecho === 0) return { x: anel, z: -anel + 1 + resto };
  if (trecho === 1) return { x: anel - 1 - resto, z: anel };
  if (trecho === 2) return { x: -anel, z: anel - 1 - resto };
  return { x: -anel + 1 + resto, z: -anel };
}

// Transforma a resposta da API em prédios, do maior para o menor (o maior fica no centro).
export function montarPredios(repositorios, agora = new Date()) {
  return repositorios
    .map((r) => ({
      nome: r.name,
      descricao: r.description ?? '',
      linguagem: r.language ?? null,
      cor: corDaLinguagem(r.language),
      tamanhoKB: r.size,
      estrelas: r.stargazers_count,
      fork: r.fork,
      atualizado: r.pushed_at,
      codigo: r.html_url,
      site: linkSeguro(r.homepage),
      altura: alturaDoPredio(r.size),
      acesas: janelasAcesas(r.pushed_at, agora),
    }))
    .sort((a, b) => b.altura - a.altura || a.nome.localeCompare(b.nome))
    .map((p, i) => ({ ...p, ...terreno(i) }));
}

// O campo "site" é escrito por qualquer pessoa. Só aceito http e https (nunca "javascript:").
export function linkSeguro(texto) {
  if (!texto) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(texto) ? texto : 'https://' + texto);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

// Aceita "usuario", "@usuario" ou o link do perfil. Devolve null se não for um nome válido no GitHub.
export function lerUsuario(texto) {
  const nome = texto.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(nome) ? nome : null;
}

export function haQuantoTempo(data, agora = new Date()) {
  const dias = Math.floor((agora - new Date(data)) / 86400000);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  if (dias < 30) return `há ${dias} dias`;
  const meses = Math.floor(dias / 30);
  if (meses < 12) return meses === 1 ? 'há 1 mês' : `há ${meses} meses`;
  const anos = Math.floor(dias / 365) || 1;
  return anos === 1 ? 'há 1 ano' : `há ${anos} anos`;
}

export const tamanhoLegivel = (kb) => (kb < 1 ? 'vazio' : kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1).replace('.', ',')} MB`);
