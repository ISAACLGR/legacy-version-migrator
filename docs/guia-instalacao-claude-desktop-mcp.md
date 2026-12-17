# Guia Completo: Como Instalar o Claude Desktop e Conectar aos Arquivos Locais (MCP)

Este guia serve como documentação de referência (memória técnica) para instalar o **Claude Desktop** no Windows e configurar o servidor local **MCP (Model Context Protocol)**, permitindo que a sua conta gratuita do Claude leia e edite arquivos do seu projeto diretamente no disco.

---

## 1. Pré-requisitos (O que você precisa ter instalado)

Para que o "servidorzinho" local funcione nos bastidores, o Windows precisa ter o **Node.js** instalado (pois é ele quem fornece o comando `npx`).

1. **Verificar se já tem o Node.js:**
   * Abra o terminal (PowerShell ou Prompt de Comando) e digite:
     ```bash
     node -v
     ```
   * Se aparecer um número de versão (ex: `v20.x.x` ou `v22.x.x`), já está pronto.
2. **Caso não tenha o Node.js:**
   * Acesse o site oficial: [https://nodejs.org/](https://nodejs.org/)
   * Baixe a versão **LTS** (Recomendada para a maioria dos usuários).
   * Execute o instalador clicando em *Next* até concluir e **reinicie o terminal/computador** para o Windows reconhecer o comando.

---

## 2. Como Baixar e Instalar o Claude Desktop (Windows)

Caso o aplicativo ainda não esteja instalado no computador:

1. **Baixar o instalador oficial:**
   * Acesse: [https://claude.ai/download](https://claude.ai/download)
   * Clique na opção para **Windows** (baixa o arquivo `Claude-Setup-x64.exe`).
2. **Instalar:**
   * Dê um duplo clique no arquivo baixado e aguarde a instalação automática finalizar.
3. **Fazer Login:**
   * Assim que o aplicativo abrir, clique para entrar e faça login com a sua **conta gratuita do Claude** pelo navegador.

---

## 3. Como Configurar o Servidor Local de Arquivos (MCP)

O servidor MCP permite que o Claude Desktop acesse uma ou mais pastas específicas do seu computador sem precisar pagar pela API.

### Passo A: Abrir o arquivo de configuração
1. Com o **Claude Desktop** aberto, clique no ícone de menu no canto superior esquerdo (**`☰`**).
2. Vá em **File** → **Settings** (ou pressione o atalho **`Ctrl + ,`**).
3. No menu lateral esquerdo da janela de configurações, clique na aba **Developer**.
4. Clique no botão **Edit Config**.
   * *Nota:* Isso abrirá o Explorador de Arquivos do Windows na pasta `%APPDATA%\Claude\` mostrando o arquivo **`claude_desktop_config.json`**.

### Passo B: Inserir a configuração do servidor
1. Abra o arquivo `claude_desktop_config.json` com o **Bloco de Notas**, **VS Code** ou **WebStorm**.
2. Apague o conteúdo atual (caso esteja vazio ou só tenha `{}`) e cole o código abaixo:

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem",
        "C:\\legacy-version-migrator"
      ]
    }
  }
}
```

> **Atenção ao caminho das pastas:**
> * No JSON no Windows, **sempre use duas barras invertidas (`\\`)** nos caminhos das pastas.
> * Se quiser liberar **mais de uma pasta** ao mesmo tempo, basta adicionar uma vírgula e colocar o caminho da próxima pasta abaixo, como no exemplo:
> ```json
> "args": [
>   "-y",
>   "@modelcontextprotocol/server-filesystem",
>   "C:\\legacy-version-migrator",
>   "C:\\outro-projeto"
> ]
> ```

### Passo C: Reiniciar o Claude Desktop por completo
Apenas fechar a janela no "X" não reinicia o servidor, pois o Claude continua rodando minimizado perto do relógio.

1. Salve o arquivo `claude_desktop_config.json` (`Ctrl + S`).
2. Clique na setinha para cima (**`^`**) perto do relógio do Windows (canto inferior direito da barra de tarefas).
3. Clique com o botão direito no ícone do **Claude** e escolha **Quit** (Sair).
4. Abra o **Claude Desktop** novamente pelo Menu Iniciar.

---

## 4. Como Saber se Deu Certo e Como Usar

1. **Verificação visual:** Na caixa onde você digita suas mensagens no Claude Desktop, aparecerá um **ícone de ferramentas / martelo** (ou conector) indicando que o servidor `filesystem` está ativo.
2. **Fluxo de trabalho com o WebStorm / VS Code:**
   * Deixe seu projeto aberto no **WebStorm** para visualizar as alterações em tempo real e usar o autocomplete gratuito do Windsurf/Copilot.
   * No **Claude Desktop**, peça diretamente: *"Leia o arquivo `index.html` da minha pasta e crie a estrutura inicial"* ou *"Analise os arquivos de `C:\legacy-version-migrator` e corrija o erro X"*.
   * O Claude pedirá permissão na primeira vez para ler/gravar o arquivo. Após permitir, ele salva direto no seu disco e o código aparece atualizado na hora dentro do seu editor.

---

## 5. Solução Rápida de Problemas

* **Erro ao iniciar o servidor / ícone de ferramentas não aparece:**
  * Verifique se você colocou **duas barras (`\\`)** no caminho da pasta dentro do JSON.
  * Confirme se não falta ou sobra nenhuma vírgula no arquivo JSON.
  * Teste rodar `npx -v` no PowerShell para ter certeza de que o Node.js está funcionando.
