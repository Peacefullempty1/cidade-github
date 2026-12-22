# Cidade do GitHub

Digite um usuário do GitHub e veja cada projeto virar um prédio em 3D.

**Veja no ar: [cidade-github.vercel.app](https://cidade-github.vercel.app)**

| Na cidade | No GitHub |
|---|---|
| Altura do prédio | tamanho do projeto |
| Cor do topo | linguagem principal |
| Janelas acesas | atividade recente |
| Feixe de luz | estrelas |

O maior projeto fica no centro. Clique em um prédio para ver os detalhes, abrir o site ou o código.

## Rodar no computador

Precisa só do Node 22 ou mais novo. Não há nada para instalar.

    npm run dev     # abre em http://localhost:5180
    npm test        # testa as regras da cidade

## Como o código está dividido

- `js/regras.js`: as contas (altura, janelas, posição). Sem 3D e sem internet, por isso é a parte testada.
- `js/github.js`: conversa com a API do GitHub, trata os erros e guarda a resposta por 1 hora.
- `js/cidade.js`: o 3D, com Three.js e shaders próprios.
- `js/main.js`: a tela. Liga a busca, a lista, os detalhes e a cidade.

## Decisões

- **Altura em escala logarítmica.** Projetos vão de 0 KB a gigabytes. Em escala direta, um só esconderia todos os outros.
- **Sem servidor próprio.** A API pública aceita consulta do navegador, com 60 por hora para cada visitante. Cada cidade usa 2. Um servidor único dividiria esse limite entre todos.
- **Um só objeto 3D com muitas cópias** (instanced mesh). Uma cidade de 100 projetos é desenhada quase de uma vez, e roda bem no celular.
- **Texto do GitHub nunca vira HTML**, e links só são aceitos com http ou https. Nome, descrição e site são escritos por qualquer pessoa.

## Limites conhecidos

- Mostra os 100 projetos públicos mais recentes.
- Tamanho não é qualidade: imagens e arquivos pesados também deixam o prédio mais alto.
