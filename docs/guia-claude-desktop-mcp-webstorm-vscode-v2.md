# Guia Completo: Claude Desktop + MCP (Arquivos Locais, WebStorm e VS Code)

Este guia atualizado (v2) funciona como sua memória técnica completa para instalar o **Claude Desktop** no Windows (usando sua conta gratuita) e conectá-lo via **MCP (Model Context Protocol)** diretamente às pastas do seu computador, ao **WebStorm** e ao **Visual Studio Code (VS Code)**.

---

## 1. Pré-requisitos (Instalação Base no Windows)

Para que os servidores locais funcionem nos bastidores sem cobrar API, você precisa de duas ferramentas gratuitas instaladas:

### A. Node.js (Fornece o comando `npx`)
1. Abra o PowerShell ou Prompt de Comando e teste se já possui:
   ```bash
   node -v
   ```
2. Se der erro ou não aparecer um número de versão (ex: `v20.x.x` ou `v22.x.x`), baixe e instale a versão **LTS** em: [https://nodejs.org/](https://nodejs.org/)
3. Reinicie o computador ou feche e abra o terminal após instalar.

### B. Claude Desktop
1. Baixe o instalador oficial para Windows (`Claude-Setup-x64.exe`) em: [https://claude.ai/download](https://claude.ai/download)
2. Execute o arquivo e faça login com sua **conta gratuita do Claude** pelo navegador.

---

## 2. Onde Fica o Arquivo de Configuração do Claude Desktop

Todas as conexões MCP são adicionadas em um único arquivo JSON no Windows:

* **Caminho exato:** `%APPDATA%\Claude\claude_desktop_config.json`
* **Como abrir rápido pela interface:**
  1. No **Claude Desktop**, clique no menu superior esquerdo (**`☰`**) → **File** → **Settings** (ou aperte **`Ctrl + ,`**).
  2. Vá na aba **Developer** e clique em **Edit Config**.
  3. Abra o arquivo `claude_desktop_config.json` com o Bloco de Notas, WebStorm ou VS Code.

---

## 3. Configuração 1: Acesso Direto às Pastas (Filesystem MCP)

Permite que o Claude Desktop leia, crie e edite arquivos diretamente no seu HD, mesmo sem nenhuma IDE aberta.

Adicione dentro de `"mcpServers"`:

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

> **Dica:** No JSON do Windows, **sempre use duas barras invertidas (`\\`)** nos caminhos. Para liberar mais de uma pasta, basta separar por vírgula dentro de `"args"`.

---

## 4. Configuração 2: Conectar ao Servidor MCP Nativo do WebStorm

O WebStorm possui um servidor MCP embutido. Quando conectado ao Claude Desktop, o Claude passa a enxergar o projeto aberto na tela, ler diagnósticos de erro da IDE, editar arquivos com histórico de desfazer (`Ctrl + Z`) e rodar comandos no terminal integrado.

### Passo A: Ativar e Copiar no WebStorm
1. No WebStorm, abra **Settings** (`Ctrl + Alt + S`) → **Tools** → **MCP Server** (ou clique no ícone de MCP na barra superior/ferramentas).
2. Deixe a caixa **`MCP Server`** marcada (como na sua captura de tela).
3. Na parte inferior esquerda da janela do MCP Server, clique em **`Copy Config ▾`** e escolha a opção para **Claude** (ou *Stdio Config*).
   * *Alternativa universal via proxy oficial da JetBrains:* Caso prefira usar o pacote padrão que se conecta automaticamente a qualquer IDE JetBrains aberta (WebStorm, IntelliJ, PhpStorm), você pode usar:
     ```json
     "jetbrains": {
       "command": "npx",
       "args": [
         "-y",
         "@jetbrains/mcp-proxy"
       ]
     }
     ```

### Passo B: Colar no `claude_desktop_config.json`
Junte o bloco copiado dentro de `"mcpServers"` no seu arquivo de configuração do Claude Desktop.

*(Nota sobre o aviso `"Port mismatch detected"` ao lado do GitHub Copilot no WebStorm: refere-se apenas à integração interna do Copilot com a porta da IDE e não impede o Claude Desktop de conectar).*

---

## 5. Configuração 3: Conectar ao Visual Studio Code (VS Code)

O VS Code não ativa um servidor MCP para clientes externos de fábrica como o WebStorm, mas basta instalar uma extensão leve no Marketplace para ter exatamente os mesmos recursos (ler arquivos abertos, rodar terminal, ler erros do painel *Problems* e editar código).

### Passo A: Instalar a extensão no VS Code
1. Abra o **VS Code** e vá na aba **Extensões** (`Ctrl + Shift + X`).
2. Pesquise por **`MCP Server`** (recomendadas: **`vscode-mcp-server`** de *JuehangQin* ou **`mcp-server-vscode`** de *malvex*) e clique em **Install**.
3. Verifique na barra inferior direita do VS Code se o status do servidor MCP aparece ativo (ex: rodando na porta `3000` ou via `stdio`).

### Passo B: Adicionar no `claude_desktop_config.json`
* Se usar a extensão **`vscode-mcp-server`** (porta HTTP local padrão `3000`):
  ```json
  "vscode": {
    "command": "npx",
    "args": [
      "-y",
      "mcp-remote@next",
      "http://localhost:3000/mcp"
    ]
  }
  ```
* Se usar a extensão **`mcp-server-vscode`** (conexão direta via `npx`):
  ```json
  "vscode": {
    "command": "npx",
    "args": [
      "-y",
      "github:malvex/mcp-server-vscode"
    ]
  }
  ```

---

## 6. Modelo Completo Pronto (`claude_desktop_config.json`)

Se quiser deixar os **três recursos configurados juntos** no mesmo arquivo (Pastas + WebStorm + VS Code), basta colar este modelo completo no seu `claude_desktop_config.json`:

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
    },
    "jetbrains": {
      "command": "npx",
      "args": [
        "-y",
        "@jetbrains/mcp-proxy"
      ]
    },
    "vscode": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote@next",
        "http://localhost:3000/mcp"
      ]
    }
  }
}
```

---

## 7. Como Aplicar e Reiniciar Corretamente

Sempre que editar o arquivo `claude_desktop_config.json`, você precisa reiniciar o **Claude Desktop** por completo (apenas fechar no "X" deixa ele rodando minimizado):

1. Salve o arquivo `claude_desktop_config.json` (`Ctrl + S`).
2. Certifique-se de que o **WebStorm** (ou o **VS Code**) já esteja aberto com o seu projeto.
3. Clique na setinha para cima (**`^`**) perto do relógio do Windows (canto inferior direito).
4. Clique com o botão direito no ícone do **Claude** e selecione **Quit** (Sair).
5. Abra o **Claude Desktop** novamente pelo Menu Iniciar.
6. Confira se o ícone de **ferramentas / conector** apareceu na caixa de mensagem do Claude e se no WebStorm o status mudou de *"No active connections"* para conectado.
