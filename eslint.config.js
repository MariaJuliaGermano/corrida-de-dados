import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';

/* ----------------------------------------------------------
   Regra "sem DOM" do cliente (seção 3 do docs/PLANO.md).
   Toda manipulação de tela é JSX + estado + props.
   ---------------------------------------------------------- */
const GLOBAIS_PROIBIDOS = [
  'document',
  'window',
  'location',
  'navigator',
  'history',
  'alert',
  'confirm',
  'prompt',
  'matchMedia',
  'getComputedStyle',
  'requestAnimationFrame',
  'MutationObserver',
  'ResizeObserver',
  'IntersectionObserver',
].map((name) => ({ name, message: 'Regra "sem DOM": use JSX, estado, props e handlers on* (seção 3 do plano).' }));

const SINTAXE_PROIBIDA = [
  ['querySelector', 'querySelectorAll', 'getElementById', 'getElementsByClassName', 'getElementsByTagName',
    'createElement', 'appendChild', 'removeChild', 'insertRow', 'deleteRow', 'insertAdjacentHTML',
    'addEventListener', 'removeEventListener', 'showModal', 'setProperty'].map((metodo) => ({
    selector: `CallExpression[callee.property.name='${metodo}']`,
    message: `Regra "sem DOM": "${metodo}()" é proibido no cliente. Use JSX e estado.`,
  })),
  ['classList', 'innerHTML', 'outerHTML', 'textContent', 'innerText', 'dataset'].map((propriedade) => ({
    selector: `MemberExpression[property.name='${propriedade}']`,
    message: `Regra "sem DOM": "${propriedade}" é proibido. Use className, children e props.`,
  })),
  {
    selector: "MemberExpression[property.name='style'][object.type!='ObjectExpression']",
    message: 'Regra "sem DOM": não altere element.style. Use style={{ }} no JSX.',
  },
  {
    selector: "JSXAttribute[name.name='ref']",
    message: 'Regra "sem DOM": nada de ref apontando para elemento.',
  },
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
    message: 'Regra "sem DOM": dangerouslySetInnerHTML é proibido.',
  },
].flat();

export default [
  {
    ignores: ['**/node_modules/**', '**/dist/**', 'u1/**', 'infra/**', 'coverage/**'],
  },

  js.configs.recommended,

  // Servidor e arquivos de configuração (Node)
  {
    files: ['server/**/*.js', '*.js', 'client/vite.config.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
    },
  },

  // process.env só pode ser lido em server/src/config.js (contrato de deploy)
  {
    files: ['server/**/*.js'],
    ignores: ['server/src/config.js'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'process', property: 'env', message: 'Leia variáveis de ambiente só em server/src/config.js.' },
      ],
    },
  },

  // Cliente React
  {
    files: ['client/src/**/*.{js,jsx}'],
    plugins: { react, 'react-hooks': reactHooks },
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      // Sem globals.browser de propósito: o cliente não deve depender da API do navegador.
      // sessionStorage é a API de armazenamento (não é DOM): guarda o token da sala por aba (decisão D6).
      globals: { ...globals.es2024, console: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly',
        setInterval: 'readonly', clearInterval: 'readonly', sessionStorage: 'readonly' },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/prop-types': 'off',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-restricted-globals': ['error', ...GLOBAIS_PROIBIDOS],
      'no-restricted-syntax': ['error', ...SINTAXE_PROIBIDA],
      'no-restricted-properties': [
        'error',
        { object: 'process', property: 'env', message: 'O cliente não usa variáveis de ambiente (seção 9.1).' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/server/**', '**/modelo/**'], message: 'O cliente nunca importa o modelo do servidor.' },
          ],
        },
      ],
    },
  },
];
