---
applyTo: "**"
projeto: "[[legacy-version-migrator]]"
atualizado_em: 17/12/2026
tags:
  - memoria-ia
  - tarefas
status: ativo
---

# 📋 Tarefas do Projeto: legacy-version-migrator

> [!info] Vínculos na Central
> - **Regras Globais:** `C:\memoria_ia\geral.instructions.md` ([[geral.instructions]])
> - **Projeto:** [[legacy-version-migrator]]

---

## ✅ Concluídas

- [x] **17/12/2026** - Corrigir salvamento de arquivos reservados no JSON (garantir diretório existe)
- [x] **17/12/2026** - Detectar modificação em arquivos reservados (comparar data de modificação com reservedAt)
- [x] **17/12/2026** - Adicionar indicador visual "Editado" na lista de arquivos reservados
- [x] **17/12/2026** - Adicionar botão "Comitar" para arquivos modificados
- [x] **17/12/2026** - Criar handler IPC `commit-reserved-file` no main.js
- [x] **17/12/2026** - Implementar lógica de commit: copiar para versões (V301), commitar Git, criar tag
- [x] **17/12/2026** - Migrar armazenamento de arquivos reservados de JSON para SQLite (better-sqlite3)
- [x] **17/12/2026** - Implementar detecção de modificação por hash SHA256 (mais confiável que mtime)
- [x] **17/12/2026** - Remover arquivo dos reservados após commit (DELETE do banco SQLite)
- [x] **17/12/2026** - Adicionar botão "Limpar Banco SQLite" na interface para testes

---

## 🔄 Em Andamento

- [ ] **17/12/2026** - Testar fluxo completo de reserva → edição → commit

---

## 📝 Pendentes

- [ ] Adicionar botão "Liberar" (remover da lista de reservados sem commitar)
- [ ] Adicionar indicador de "última versão" na lista de versões
- [ ] Implementar busca avançada em arquivos reservados
- [ ] Adicionar atalhos de teclado para ações comuns
- [ ] Melhorar responsividade da interface (validar com workflow)
- [ ] Adicionar testes automatizados
- [ ] Configurar lint/typecheck

---

## 🐛 Bugs Conhecidos

- Nenhum bug conhecido no momento

---

## 💡 Sugestões Futuras

- [ ] Suporte a múltiplos padrões de versão simultâneos
- [ ] Integração com GitHub/GitLab remoto
- [ ] Visualização de diff entre versões
- [ ] Exportar relatório de migrações
- [ ] Interface dark mode


