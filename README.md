# Rastreia

MVP acadêmico de rastreamento de autopeças para a empresa fictícia **Autopeças Horizonte**. O operador de estoque registra entradas, transferências e saídas; a gerência consulta saldos e histórico. São quatro telas: Início, Produtos, Movimentações e Histórico.

## Executar

Requer **Node.js 24** e npm. Na pasta do projeto:

```bash
npm install
npm run dev
```

Acesse `http://localhost:3100`. O SQLite é criado em `./data/rastreia.db`, ignorado pelo Git. Para outro arquivo, defina `DATABASE_PATH=/caminho/estoque.db` antes do comando. Não há login: o sistema é para demonstração acadêmica local, com operador fixo e explícito como **Operador demonstrativo**.

## Como funciona

- Next.js App Router, TypeScript, Tailwind CSS e CSS com tokens de cor e espaçamento. Não há fonte externa no build.
- SQLite nativo do Node 24, sem ORM. Tabelas `products`, `balances` e `movements`; chaves estrangeiras, restrições de endereço, quantidade e saldo, além de gatilhos que impedem edição ou exclusão do histórico.
- Cada movimentação usa `BEGIN IMMEDIATE`: alteração dos saldos e inclusão no histórico são confirmadas juntas ou desfeitas juntas. `busy_timeout` aguarda uma escrita concorrente. Saldo negativo, quantidade acima do disponível e transferência para o mesmo endereço são recusados.
- Cada envio possui um `request_id` único. Reenviar a mesma operação após uma falha de rede devolve o registro anterior sem duplicar saldo ou histórico.
- O seed idempotente cadastra seis autopeças fictícias e os endereços fixos A01, A03, B08 e C01. Todos os saldos começam em zero, sem movimentações fictícias. Reiniciar não recria saldos.
- QR gerado para cada produto no formato estável `rastreia:product:CODIGO`. A seleção aceita câmera, imagem de QR ou digitação do código/conteúdo completo. A câmera só é aberta por ação do usuário e é encerrada ao fechar ou sair da tela.
- Histórico consulta todos os registros persistidos; Início mostra apenas os cinco mais recentes.

| Tabela | Colunas principais | Papel |
| --- | --- | --- |
| `products` | `id`, `code`, `description`, `created_at` | Catálogo com código único |
| `balances` | `product_id`, `address`, `quantity` | Saldo por produto e endereço |
| `movements` | `id`, `product_id`, `type`, `quantity`, `origin`, `destination`, `operator`, `request_id`, `created_at` | Histórico imutável |

## Roteiro de demonstração, cerca de 3 minutos

1. Em **Produtos**, escolha **Pastilha de freio** (`PF-001`) e mostre saldos zerados. Leia seu QR com a câmera ou envie uma imagem do QR para localizar `PF-001`; se a câmera não estiver disponível, digite `rastreia:product:PF-001`.
2. Em **Movimentações**, selecione a pastilha e registre **entrada de 5** em **A03**.
3. Registre **transferência de 2** de **A03** para **B08**. Em Produtos, confira **A03 = 3**, **B08 = 2** e **total = 5**.
4. Em **Histórico**, mostre os dois registros. Tente transferir **4** de A03 para B08: o sistema recusa e conserva o formulário e o histórico.
5. Registre **saída de 1** de B08. O saldo total passa a **4**. Reabra Produtos ou reinicie o servidor e confirme que o saldo permanece.

## Verificação

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

Na primeira execução do Playwright, se o navegador não estiver instalado, rode `npx playwright install chromium`.

Resultado executado: **5 testes de banco e 2 testes E2E aprovados**, além de typecheck, lint, verificação Prettier e build. Os testes de banco usam arquivos temporários. O Playwright inicia a aplicação na **porta 3101**, limpa apenas `test-results/e2e.db` e gera capturas em `test-results/screenshots/`; não altera o banco de demonstração da porta 3100. O E2E cobre o roteiro, cadastro e pesquisa, QR por imagem, erros de saldo e endereço, reabertura, contraste do token secundário, largura mobile e cancelamento de câmera simulada antes de a captura estar pronta. Os testes de banco cobrem seed, validação, rollback simulado, reenvio sem duplicação, histórico imutável e persistência após reabrir o SQLite.

## Decisões, dificuldades e limites reais

O código de estoque ficou no servidor; tipos e endereços compartilhados ficam em `src/lib/model.ts`. Essa separação corrigiu uma falha de compilação observada no primeiro teste de navegador, quando um componente cliente importou o módulo `node:sqlite`. A verificação mobile encontrou largura excedente causada pelo input oculto de imagem; o CSS foi corrigido e as quatro telas foram verificadas sem rolagem horizontal da página. Um teste com `getUserMedia` tardio revelou que cancelar a câmera podia deixar um track ativo; o componente passou a possuir o stream e a encerrá-lo mesmo após cancelamento ou navegação.

A câmera requer **HTTPS ou localhost**. Acessar pelo IP do computador em **HTTP no celular** não fornece contexto seguro para a câmera; use HTTPS ou a alternativa manual/imagem. A câmera física não foi validada neste ambiente. O MVP não inclui autenticação, múltiplas empresas, financeiro, RFID, IA ou serviços externos. Como melhoria futura, cabem perfis de acesso, paginação do histórico e implantação com HTTPS.
