---
description: Valida responsividade em alterações de CSS/HTML
---

# Skill: Validar Responsividade

## Quando usar
Sempre que fazer alterações em arquivos HTML ou CSS que afetem o layout da interface.

## Checklist de Validação

### 1. Media Queries
- Verificar se existe `@media (max-width: 768px)` ou similar
- Garantir breakpoints para: mobile (≤768px), tablet (≤1024px), desktop (>1024px)
- Testar ajustes de padding, margin e font-size em cada breakpoint

### 2. Flexbox e Grid
- Usar `flex-wrap: wrap` em containers que podem quebrar
- Adicionar `gap` para espaçamento consistente
- Usar `flex: 1` e `min-width` para elementos que devem crescer
- Usar `flex-shrink: 0` em botões e elementos que não devem encolher

### 3. Tamanhos Fixos
- Evitar `width` fixo em pixels
- Usar `%`, `vw`, `vh`, `rem` ou `max-width` quando possível
- Se usar px fixo, garantir que não quebra em telas menores

### 4. Texto e Fontes
- Usar unidades relativas (`rem`, `em`, `%`) em vez de px fixo
- Garantir que texto não overflow em telas pequenas
- Usar `word-break: break-word` ou `overflow-wrap: break-word` se necessário

### 5. Imagens e Mídia
- Usar `max-width: 100%` em imagens
- Usar `height: auto` para manter proporção
- Considerar `object-fit: cover` ou `contain`

### 6. Scrollbars
- Adicionar estilos customizados de scrollbar em listas longas
- Garantir `overflow-y: auto` em containers com conteúdo dinâmico
- Testar scrollbar em telas pequenas

### 7. Botões e Ações
- Usar `white-space: nowrap` para evitar quebra de texto
- Garantir tamanho mínimo de toque (44px) em mobile
- Considerar empilhar botões em telas pequenas

### 8. Espaçamento
- Usar unidades relativas para padding/margin
- Reduzir espaçamento em breakpoints menores
- Garantir que elementos não colidem em telas pequenas

## Padrão de Media Query para este Projeto

```css
@media (max-width: 768px) {
  body {
    padding: 10px;
  }

  .container {
    border-radius: 12px;
  }

  .header {
    padding: 24px 20px;
  }

  .header h1 {
    font-size: 20px;
  }

  .content {
    padding: 20px;
  }

  .tabs {
    flex-wrap: wrap;
  }

  .tab {
    padding: 10px 16px;
    font-size: 13px;
  }

  .file-item {
    flex-direction: column;
    align-items: flex-start;
  }

  .file-actions {
    width: 100%;
    justify-content: flex-end;
  }

  .pagination {
    flex-wrap: wrap;
  }
}
```

## Testes Manuais
1. Reduzir largura da janela do navegador gradualmente
2. Verificar se elementos quebram de forma aceitável
3. Testar em modo de inspeção (F12) simulando dispositivos móveis
4. Verificar se não há scroll horizontal indesejado
5. Testar toque em elementos interativos
