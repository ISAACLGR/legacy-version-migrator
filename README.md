# Legacy Version Migrator

Ferramenta para migrar arquivos versionados manualmente (arquivo_V1, arquivo_V2, arquivo_V3, etc.) para Git, convertendo cada versão em um commit/tag.

## Funcionalidade

- Detecta arquivos com sufixos de versão (V1, V2, V3, v1, v2, etc.)
- Cria commits no Git para cada versão
- Opcionalmente cria tags para cada versão
- Preserva o histórico de mudanças

## Uso

```bash
python migrar.py --diretorio "caminho/para/arquivos" --padrao "_V"
```

## Padrões suportados

- `_V1`, `_V2`, `_V3` (maiúsculas)
- `_v1`, `_v2`, `_v3` (minúsculas)
- `-V1`, `-V2`, etc.
- Configurável via parâmetro
