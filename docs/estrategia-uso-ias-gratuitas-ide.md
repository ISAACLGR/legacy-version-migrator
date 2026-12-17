# Guia Estratégico: Como Usar Suas Ferramentas Gratuitas de IA no WebStorm / VS Code

Este documento funciona como um guia prático e definitivo para você aproveitar ao máximo **todas as suas ferramentas gratuitas de IA** (**Claude Desktop**, **Windsurf**, **GitHub Copilot** e **Kilo Code**) sem pagar assinaturas, sem gastar créditos de API e evitando conflitos dentro da IDE.

---

## 1. Visão Geral: O Ecossistema Gratuito Combinado

Cada ferramenta possui um limite diferente no plano gratuito. Quando você tenta usar apenas uma para tudo, ela bloqueia rápido. O segredo é **dividir as tarefas** de acordo com o ponto forte e a regra de renovação de cada uma:

| Ferramenta | Onde Roda | Papel Principal | Limite e Renovação (Plano Grátis) |
| :--- | :--- | :--- | :--- |
| **Claude Desktop + MCP** | Aplicativo Desktop (conectado à IDE via MCP) | **Trabalho pesado:** criar funcionalidades, refatorar vários arquivos, planejar e conversar sobre o projeto. | **Cota renovada a cada 5 horas.** Não gasta créditos de API e rende muito mais por não injetar prompts pesados ocultos. |
| **Windsurf (Plugin)** | Dentro do WebStorm / VS Code | **Autocomplete (`Tab`):** completar código em tempo real enquanto você digita. | **Autocomplete ilimitado.** *(Nota: após o fim do `Trial` ou dos créditos iniciais do chat Cascade, o chat trava, mas o autocomplete continua grátis).* |
| **GitHub Copilot (Plugin)** | Dentro do WebStorm / VS Code | **Reserva estratégica e edições rápidas:** tirar dúvidas pontuais na IDE ou substituir o Claude quando a cota de 5h pausar. | **50 mensagens no chat** e **2.000 sugestões de autocomplete** por mês. |
| **Kilo Code (Plugin)** | Dentro do WebStorm / VS Code | **Agente auxiliar na IDE:** automações usando modelos gratuitos nativos (`Free`) ou chave gratuita do **Groq / OpenRouter**. | Depende do provedor gratuito escolhido (ex: modelos `Free` do Kilo ou limite gratuito por minuto do Groq). |

---

## 2. Como Trabalhar na Prática (Fluxo Diário Ideal)

Em vez de tentar forçar tudo dentro de uma única aba da IDE, trabalhe com **duas janelas complementares**:

### Janela 1: Claude Desktop (O Cérebro / Arquiteto)
* **Por que usar fora da IDE?** A conta gratuita do Claude (`claude.ai`) não libera login no terminal *Claude Code* nem chave de API para extensões. Porém, conectando o **Claude Desktop** ao servidor **MCP** do WebStorm (ou *Filesystem*), ele lê e edita os arquivos do seu projeto diretamente no disco.
* **Vantagem de economia:** Como o Claude Desktop envia mensagens limpas (sem injetar centenas de regras de agente nos bastidores), sua cota gratuita dura muito mais tempo antes de entrar na pausa de 5 horas.
* **Fluxo:** Você pede as alterações no chat do Claude Desktop, autoriza a edição quando solicitado e acompanha os arquivos atualizando na hora dentro da IDE.

### Janela 2: WebStorm / VS Code (O Editor / Revisão)
* Fica aberto ao lado (ou em outro monitor) para você visualizar as mudanças em tempo real, conferir erros de sintaxe, rodar o terminal e fazer ajustes manuais.
* **Enquanto você digita:** O plugin do **Windsurf** completa suas linhas de código automaticamente (`Tab`) de forma ilimitada e gratuita.
* **Quando precisar de ajuda rápida sem sair do editor:** Use o painel de chat do **GitHub Copilot** (aproveitando suas 50 mensagens mensais gratuitas) ou o **Kilo Code** configurado com modelos gratuitos.

---

## 3. Ajustes Obrigatórios na IDE para Evitar Conflitos

Para que os plugins não briguem entre si nem travem seu editor:

### A. Evitar conflito no Autocomplete (Windsurf vs. GitHub Copilot)
Se ambos ficarem tentando sugerir código cinza ao mesmo tempo enquanto você digita, um sobrepõe o outro e consome a cota mensal do Copilot à toa:
1. No WebStorm, vá em **Settings** (`Ctrl + Alt + S`) → **Languages & Frameworks** → **GitHub Copilot**.
2. **Desmarque** a opção de sugestões automáticas (*Enable automatic completions* / *Inline suggestions*).
3. Mantenha ativo apenas o autocomplete do **Windsurf** (que é ilimitado no plano gratuito).

### B. Limpar plugins que não funcionam no plano gratuito
* **Claude Code [Beta] (Plugin da IDE):** Pode ser desinstalado em **Settings > Plugins > Installed**, pois exige assinatura paga (*Claude Pro/Max*) ou créditos pré-pagos de API. Toda a força do Claude será usada pelo aplicativo **Claude Desktop + MCP**.
* **Chat do Windsurf (Cascade):** Após o término do período `Trial` ou dos créditos iniciais, ignore a aba de chat do Windsurf e use o plugin apenas para o autocomplete (`Tab`).

### C. Configurar o Kilo Code apenas para uso gratuito (Opcional / Reserva)
Se mantiver o **Kilo Code** instalado no WebStorm como agente reserva:
1. Nunca deixe modelos pagos da Anthropic selecionados (como *Claude Opus 5.5* ou *Sonnet* no provedor padrão Kilo), pois exigem saldo.
2. Na barra inferior do chat do Kilo Code, selecione apenas modelos marcados como **`Free`** (como versões gratuitas de *Qwen* ou *DeepSeek*) ou conecte uma chave gratuita do **Groq** / **OpenRouter** nas configurações de *Providers*.

---

## 4. Resumo de Decisão Rápida: "Qual IA eu abro agora?"

* **Quero criar uma tela, refatorar vários arquivos ou resolver um bug complexo:**
  → Abra o **Claude Desktop** (conectado via MCP ao projeto).
* **Estou digitando código manualmente e quero que a IDE complete as linhas:**
  → Continue digitando no WebStorm usando o **Windsurf (`Tab`)**.
* **O Claude Desktop entrou na pausa de 5 horas e preciso terminar uma tarefa:**
  → Use o chat do **GitHub Copilot** dentro do WebStorm (suas 50 mensagens mensais) ou o **Kilo Code** em modo `Free` / Groq.
* **Quero fazer uma pergunta rápida sobre uma linha selecionada sem sair da IDE:**
  → Selecione o código e pergunte no **GitHub Copilot**.
