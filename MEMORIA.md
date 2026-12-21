# Memória do Projeto - Legacy Version Migrator

Sincronizado em: 2026-12-17

## Visão Geral
Electron app (PT-BR) para migrar arquivos versionados manualmente (arquivo_V1, arquivo_V2, etc.) para Git, convertendo cada versão em commit/tag.

## Estrutura de Arquivos
- `main.js` - Processo principal Electron. IPC handlers: select-directory, scan-directory, migrate-to-git, migrate-all-to-git, generate-test-structure, list-loose-files, list-versioned-files, get-file-versions, reserve-file, download-file, save-config, load-config, list-git-versions, get-file-tags, get-file-commits, check-file-in-git, list-reserved-files, commit-reserved-file, clear-database.
- `renderer.js` - Lógica da UI. Tabs: Migração para Git, Arquivos Solto, Meus Fontes, Versões, Versões Git, Gerar Estrutura de Teste.
- `preload.js` - ContextBridge expondo `electronAPI` ao renderer.
- `index.html` - UI completa (estilos embutidos).
- `package.json` - Electron + electron-builder + better-sqlite3. Script: `start` usa `C:\libs\electron\45.3.2\electron.exe .`.

## Banco de Dados SQLite
- `DB_PATH = app.getPath('userData')/legacy-migrator.db` (better-sqlite3)
- Tabela `reserved_files`: id, name (UNIQUE), path, version, reservedAt, hash, created_at, updated_at
- Índices: idx_name, idx_reservedAt
- `initializeDatabase()` chamado no `app.whenReady()`
- `migrateFromJson()` migra dados antigos de `reserved-files.json` para SQLite e faz backup (`.backup`)
- `calculateFileHash(filePath)` - SHA256 para detecção de modificação
- `appendReservedFile(entry)` - INSERT/UPDATE no SQLite com hash do arquivo

## IPC Handlers Reservados
- `list-reserved-files`: consulta SQLite, calcula hash atual, detecta `isModified` (comparação SHA256), retorna paginado
- `commit-reserved-file`: copia arquivo reservado para versão (V{max+1}) em `versionDirectory`, commit/tag no Git, DELETE do banco após commit
- `clear-database`: DELETE ALL de `reserved_files`

## Caminhos Padrão (renderer.js)
- `currentDirectory = C:\fontes`
- `fontesDirectory = C:\fontes\fontes`
- `versionDirectory = C:\fontes\versoes`

## Fluxo de Migração
1. Usuário seleciona diretório com arquivos versionados.
2. `scan-directory` agrupa arquivos por nome base, ordena por versão.
3. `migrate-to-git` copia cada versão para o nome base no repositório Git, faz commit e (opcional) tag.

## Fluxo All Git (`migrate-all-to-git`)
- Usa `gitExec` com `GIT_TERMINAL_PROMPT=0` (evita travar aguardando input interativo)
- Configura `user.name`, `user.email`, `commit.gpgSign false` ao init
- Usa `--no-gpg-sign` nos commits
- Envia progresso por versão (`Versão X de Y migrada: nome`)

## Fluxo Reservar → Editar → Commitar
- `reserve-file`: copia versão para fontes (sem sufixo), registra no SQLite com hash SHA256, commit/tag no Git se não existir.
- `list-reserved-files`: detecta se arquivo foi modificado (`isModified`) comparando hash atual com hash salvo.
- `commit-reserved-file`: cria nova versão (V{max+1}) em versãoDirectory, commita Git, cria tag, remove do banco.
- `clear-database`: limpa todos os reservados do SQLite.

## Fluxo Reservar/Baixar (antigo)
- `download-file`: copia versão para fontes (com sufixo), commit/tag no Git se versão > máxima.

## Documentação (docs/)
Guias em PT-BR sobre Claude Desktop + MCP, WebStorm/VS Code, IA gratuita e configuração Kilo. Não são código do app.

## Como Rodar
`npm start` (requer Electron em `C:\libs\electron\45.3.2\electron.exe`).

## Observações
- Não há testes automatizados.
- Não há lint/typecheck configurado.
- Config persistida em `app.getPath('userData')/config.json`.
- Arquivos reservados rastreados em SQLite `app.getPath('userData')/legacy-migrator.db`.
- JSON antigo (`reserved-files.json`) migrado automaticamente e renomeado para `.backup`.
- Arquivo `main.js.backup` existe no diretório raiz.
- `.gitignore` ignora `*.db`, `*.db-shm`, `*.db-wal`, `*.backup`, `*.bak`.
