# Memória do Projeto - Legacy Version Migrator

Sincronizado em: 2026-12-17

## Visão Geral
Electron app (PT-BR) para migrar arquivos versionados manualmente (arquivo_V1, arquivo_V2, etc.) para Git, convertendo cada versão em commit/tag.

## Estrutura de Arquivos
- `main.js` - Processo principal Electron. IPC handlers: select-directory, scan-directory, migrate-to-git, migrate-all-to-git, generate-test-structure, list-loose-files, list-versioned-files, get-file-versions, reserve-file, download-file, save-config, load-config, list-git-versions, get-file-tags, get-file-commits, check-file-in-git, list-reserved-files.
- `renderer.js` - Lógica da UI. Tabs: Migração para Git, Arquivos Solto, Meus Fontes, Versões, Versões Git, Gerar Estrutura de Teste.
- `preload.js` - ContextBridge expondo `electronAPI` ao renderer.
- `index.html` - UI completa (estilos embutidos).
- `package.json` - Electron + electron-builder. Script: `start` usa `C:\libs\electron\45.3.2\electron.exe .`.

## Caminhos Padrão (renderer.js)
- `currentDirectory = C:\fontes`
- `fontesDirectory = C:\fontes\fontes`
- `versionDirectory = C:\fontes\versoes`

## Arquivos Reservados (JSON)
- `RESERVED_FILES_FILE = app.getPath('userData')/reserved-files.json`
- `reserve-file` grava cada arquivo reservado no JSON (`appendReservedFile`)
- `list-loose-files` exclui arquivos já reservados do JSON
- `list-reserved-files` lê do JSON para a aba "Meus Fontes"

## Fluxo de Migração
1. Usuário seleciona diretório com arquivos versionados.
2. `scan-directory` agrupa arquivos por nome base, ordena por versão.
3. `migrate-to-git` copia cada versão para o nome base no repositório Git, faz commit e (opcional) tag.

## Fluxo All Git (`migrate-all-to-git`)
- Usa `gitExec` com `GIT_TERMINAL_PROMPT=0` (evita travar aguardando input interativo)
- Configura `user.name`, `user.email`, `commit.gpgSign false` ao init
- Usa `--no-gpg-sign` nos commits
- Envia progresso por versão (`Versão X de Y migrada: nome`)

## Fluxo Reservar/Baixar
- `reserve-file`: copia versão para fontes (sem sufixo), registra no JSON reservado, commit/tag no Git se não existir.
- `download-file`: copia versão para fontes (com sufixo), commit/tag no Git se versão > máxima.

## Documentação (docs/)
Guias em PT-BR sobre Claude Desktop + MCP, WebStorm/VS Code, IA gratuita e configuração Kilo. Não são código do app.

## Como Rodar
`npm start` (requer Electron em `C:\libs\electron\45.3.2\electron.exe`).

## Observações
- Não há testes automatizados.
- Não há lint/typecheck configurado.
- Config persistida em `app.getPath('userData')/config.json`.
- Arquivos reservados rastreados em `app.getPath('userData')/reserved-files.json`.
