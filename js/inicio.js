'use strict';

/* ==========================================================
   Corrida de Dados - página inicial
   Valida os nomes e abre jogo.html passando os nomes na URL:
   jogo.html?jogador=Ana&jogador=Bruno
   ========================================================== */

const PADRAO_NOME = /^[\p{L}\p{N} ]+$/u;

const form = document.getElementById('form-config');
const radiosQuantidade = form.querySelectorAll('input[name="quantidade"]');
const camposPiloto = Array.from(form.querySelectorAll('.campo-piloto'));
const campoErro = document.getElementById('erro-config');

function inputDoCampo(campo) {
  return campo.querySelector('input');
}

function quantidadeSelecionada() {
  return Number(form.querySelector('input[name="quantidade"]:checked').value);
}

function atualizarCamposVisiveis() {
  const quantidade = quantidadeSelecionada();
  camposPiloto.forEach((campo, indice) => {
    const ativo = indice < quantidade;
    campo.classList.toggle('oculto', !ativo);
    inputDoCampo(campo).disabled = !ativo;
  });
}

function limparErros() {
  campoErro.textContent = '';
  camposPiloto.forEach((campo) => inputDoCampo(campo).classList.remove('invalido'));
}

function falhar(input, mensagem) {
  campoErro.textContent = mensagem;
  input.classList.add('invalido');
  input.focus();
  return null;
}

function validarNomes() {
  const quantidade = quantidadeSelecionada();
  const nomes = [];

  for (let i = 0; i < quantidade; i++) {
    const input = inputDoCampo(camposPiloto[i]);
    const nome = input.value.trim().replace(/\s+/g, ' ');
    const rotulo = `Piloto ${i + 1}`;

    if (nome === '') {
      return falhar(input, `Digite o nome do ${rotulo}.`);
    }
    if (nome.length < 2) {
      return falhar(input, `O nome do ${rotulo} precisa ter pelo menos 2 letras.`);
    }
    if (!PADRAO_NOME.test(nome)) {
      return falhar(input, `O nome do ${rotulo} só pode ter letras, números e espaços.`);
    }
    if (nomes.some((outro) => outro.toLowerCase() === nome.toLowerCase())) {
      return falhar(input, `Já existe um piloto chamado ${nome}. Use nomes diferentes.`);
    }

    input.value = nome;
    nomes.push(nome);
  }

  return nomes;
}

function preencherComNomesAnteriores() {
  const anteriores = new URLSearchParams(window.location.search).getAll('jogador').slice(0, 4);
  if (anteriores.length < 2) {
    return;
  }
  const radio = form.querySelector(`input[name="quantidade"][value="${anteriores.length}"]`);
  if (radio) {
    radio.checked = true;
  }
  anteriores.forEach((nome, indice) => {
    inputDoCampo(camposPiloto[indice]).value = nome;
  });
}

/* ---------- Eventos ---------- */

radiosQuantidade.forEach((radio) => {
  radio.addEventListener('change', () => {
    atualizarCamposVisiveis();
    limparErros();
  });
});

camposPiloto.forEach((campo) => {
  inputDoCampo(campo).addEventListener('input', (evento) => {
    evento.target.classList.remove('invalido');
  });
});

form.addEventListener('submit', (evento) => {
  evento.preventDefault();
  limparErros();

  const nomes = validarNomes();
  if (!nomes) {
    return;
  }

  const parametros = new URLSearchParams();
  nomes.forEach((nome) => parametros.append('jogador', nome));
  window.location.href = `jogo.html?${parametros.toString()}`;
});

/* ---------- Início ---------- */

preencherComNomesAnteriores();
atualizarCamposVisiveis();
inputDoCampo(camposPiloto[0]).focus();
