# Corrida de Dados

Jogo de corrida por turnos para 2 a 4 pessoas na mesma tela, feito em HTML, CSS e JavaScript puros.

## Objetivo

Atender à especificação do jogo da Unidade 1: um jogo local, com animação, vários jogadores humanos e código organizado em classes, já pensado para virar uma versão online.

## Como jogar

1. Abra `index.html` no navegador.
2. Escolha de 2 a 4 pilotos, digite os nomes e clique em **Iniciar corrida**.
3. Na sua vez, clique em **Rolar dado** (ou aperte a barra de espaço). O carro anda o número tirado.
4. Casas `+3` são turbo, casas `−3` são óleo. Quem tira 6 joga de novo.
5. O primeiro a chegar à casa 24 ganha 1 vitória no placar. A corrida seguinte começa com outro piloto.

## Estrutura

```
index.html        Página inicial (configuração dos pilotos)
jogo.html         Página do jogo
css/base.css      Estilos comuns (cores, botões, figura do carro)
css/inicio.css    Estilos da página inicial
css/jogo.css      Estilos da página do jogo
js/inicio.js      Validação dos nomes e envio para jogo.html
js/modelo.js      Classes do jogo: Dado, Carro, Jogador, Pista, Jogo
js/jogo.js        Interface: animações, placar, tabela, listas e eventos
```

## Onde cada requisito está atendido

| Requisito | Onde |
|---|---|
| Animação com figuras | Carros desenhados em CSS andam casa a casa (`posicionarCarro` / `animarCarro` em `jogo.js`); dado anima ao rolar; carro derrapa no óleo e acende no turbo |
| Pelo menos 2 jogadores humanos | 2 a 4 pilotos na mesma tela, com turnos |
| Tabela dinâmica | "Histórico de jogadas": linhas inseridas a cada lance (`insertRow`), removidas pelo botão Remover, pelo limite de 12 linhas (`deleteRow`) e por "Limpar histórico" |
| Lista dinâmica | `UL` "Últimos lances" (itens entram no topo e os antigos saem) e `OL` "Posições" (recriada a cada jogada) |
| Estilos mudados por JS conforme o estado | A cada troca de turno, o JS muda a variável `--cor-vez` (botão, dado e título ficam na cor do jogador) e alterna a classe `vez` no cartão do placar e na faixa da pista |
| Resposta a eventos | `click` (rolar, remover, nova corrida, diálogo), `keydown` (barra de espaço), `submit`, `change` e `input` na página inicial |
| Placar com nomes e pontuação | Seção "Placar": nome, posição atual e vitórias de cada piloto |
| Duas páginas e passagem de parâmetros | `index.html` envia os nomes pela URL (`jogo.html?jogador=Ana&jogador=Bruno`); `jogo.js` lê com `URLSearchParams` |
| Layout CSS | CSS Grid na página do jogo e na inicial, Flexbox nos componentes, responsivo |
| Propriedades DOM atualizadas dinamicamente | `style.left`, `textContent`, `disabled`, `classList`, `dataset`, `aria-label`, `href` |
| Classes JS | `Dado`, `Carro`, `Jogador`, `Pista`, `Jogo` em `modelo.js` |
| Sem bibliotecas de terceiros | Só HTML, CSS e JS nativos, inclusive as fontes (fontes do sistema) |
| Separação completa | Nenhum `style`, `<style>`, `onclick` ou `<script>` com código dentro dos HTMLs |
| Pensado para online | Ver abaixo |

## Premissas

- O jogo roda abrindo os arquivos direto no navegador, sem servidor.
- Os nomes aceitam letras (com acento), números e espaços, de 2 a 15 caracteres, sem repetição.
- Navegadores modernos (Chrome, Edge, Firefox, Safari atuais).

## Preparação para a versão online

O arquivo `modelo.js` não acessa o DOM: ele só guarda regras e estado. Isso permite que, numa versão online:

- o mesmo modelo rode no servidor (Node.js), que vira a "fonte da verdade";
- cada navegador envie apenas `jogar(idDoJogador)`; o método já recusa jogadas fora da vez;
- o servidor devolva o objeto da jogada (simples e serializável em JSON) ou o `estado()` completo para todos os jogadores, por WebSocket;
- `jogo.js` continue igual na parte visual, trocando a chamada local por uma mensagem de rede.

## Próximos passos

- Versão online com servidor e salas de jogo.
- Sons de largada, turbo e chegada.
- Tamanho de pista e casas especiais configuráveis na página inicial.
