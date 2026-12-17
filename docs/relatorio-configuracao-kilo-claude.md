# Relatório de Configuração e Custo-Benefício: Kilo Code + Claude (Plano Gratuito) no WebStorm

## 1. Visão Geral
Este relatório documenta a configuração recomendada para o plugin **Kilo Code** integrado ao **Claude (Anthropic)** no WebStorm, trabalhando em conjunto com **Windsurf** e **GitHub Copilot** (todos em planos gratuitos). O foco desta arquitetura é maximizar o tempo de uso diário, evitar bloqueios precoces de cota e manter alta qualidade na geração de código sem custos financeiros.

---

## 2. Por que não usar o Claude Opus 5.5 "chapado" direto em tudo?
Deixar o **Claude Opus 5.5** como modelo único para todas as ações dentro da IDE é a principal causa de esgotamento imediato de cota (como o erro *"Quota resets..."*).

* **Consumo Desproporcional de Cota:** O modelo Opus possui uma janela de raciocínio muito mais pesada e cara. No plano gratuito da Anthropic, o limite de mensagens e tokens é estrito; usar o Opus em tarefas rotineiras consome a cota em 2 ou 3 interações.
* **Desperdício em Tarefas de Bastidores:** Sem separar os modelos, o Kilo Code utiliza o Opus até para ações invisíveis, como gerar títulos de sessão, resumir históricos longos e melhorar textos de prompts.
* **Latência Maior:** Respostas simples de dúvida ou sintaxe demoram mais para serem processadas pelo Opus do que por modelos intermediários ou leves.
* **Qualidade Redundante no Dia a Dia:** Para 90% das tarefas de desenvolvimento (criar componentes, ajustar funções, refatorar arquivos), o **Claude Sonnet** entrega praticamente a mesma precisão do Opus gastando uma fração do limite.

---

## 3. Configuração Ideal no Kilo Code (`Tools > Kilo Code > Models`)

| Campo de Configuração | Valor Recomendado | Justificativa Técnica e Custo-Benefício |
| :--- | :--- | :--- |
| **Default Model** | `Auto Efficient` ou `Claude Sonnet` | Garante que qualquer ação sem regra própria use um modelo equilibrado, impedindo chamadas acidentais ao Opus. |
| **Small Model** | `Claude Haiku` | Isola tarefas de bastidores (títulos de chat, compactação de contexto e melhoria de prompt) no modelo mais leve e econômico. |
| **Subagent Model** | `Not set` (ou `Claude Haiku`) | Herda o modelo eficiente padrão ou força economia máxima durante leituras secundárias de arquivos. |
| **Code** *(Model Per Mode)* | `Claude Sonnet` | Melhor custo-benefício para programação real: escreve e edita múltiplos arquivos com alta precisão sem estourar a cota. |
| **Ask** *(Model Per Mode)* | `Not set` | Evita gastar cota dedicada para perguntas simples; segue o padrão econômico. |
| **Debug** *(Model Per Mode)* | `Not set` | Mantém o comportamento padrão sem necessidade de configuração extra. |
| **Orchestrator** *(Model Per Mode)* | `Not set` | Modo legado; não consome recursos extras quando deixado no padrão. |
| **Plan** *(Model Per Mode)* | `Not set` | Planejamento herda o modelo padrão eficiente. |

> **Nota sobre o Claude Opus 5.5:** Deve ser acionado apenas manualmente, de forma pontual, caso o Claude Sonnet encontre dificuldade em resolver um bug arquitetural muito complexo.

---

## 4. Divisão Estratégica Entre as Ferramentas Gratuitas no WebStorm
Como você possui três ecossistemas gratuitos instalados simultaneamente (**Windsurf**, **GitHub Copilot** e **Kilo Code + Claude**), dividir as responsabilidades multiplica sua capacidade diária de trabalho:

1. **Windsurf (Autocomplete / Código Fantasma):**
   * **Função:** Completar linhas e blocos de código em tempo real enquanto você digita.
   * **Vantagem:** O plano gratuito do Windsurf oferece autocomplete ilimitado, poupando 100% das cotas do Claude e do Copilot. *(Recomendação: desative o autocomplete do Copilot para evitar conflito visual).*
2. **GitHub Copilot (Chat Rápido e Dúvidas Pontuais):**
   * **Função:** Tirar dúvidas de sintaxe, explicar trechos isolados de código e gerar funções pequenas.
   * **Vantagem:** Aproveita as mensagens mensais gratuitas do Copilot para perguntas rápidas sem tocar no limite do Claude.
3. **Kilo Code + Claude Sonnet (Agente de Engenharia e Multi-arquivos):**
   * **Função:** Criar funcionalidades completas, ler a estrutura do projeto e editar vários arquivos simultaneamente.
   * **Vantagem:** Concentra o poder de agente do Claude exclusivamente onde ele faz diferença real.

---

## 5. Resumo Comparativo: Uso Direto vs. Configuração Otimizada

| Critério | Claude Opus 5.5 Direto (Sem Otimização) | Configuração Híbrida Otimizada |
| :--- | :--- | :--- |
| **Duração da Cota Gratuita** | Muito curta (bloqueia em poucos minutos). | Prolongada (rende várias sessões de trabalho). |
| **Velocidade de Resposta** | Mais lenta para tarefas simples. | Instantânea no autocomplete e rápida no chat. |
| **Qualidade na Codificação** | Máxima, porém subutilizada em tarefas simples. | Excelente no código pesado + agilidade no dia a dia. |
| **Custo Financeiro** | R$ 0,00 (com interrupções frequentes). | R$ 0,00 (fluxo contínuo sem travamentos). |
