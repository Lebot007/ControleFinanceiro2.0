# 💰 Fluxo — Finanças Pessoais

Organizador financeiro pessoal no navegador: contas, receitas, despesas, cartões, parcelas, orçamento, metas e relatórios. O assistente interpreta pedidos em português e prepara cadastros no próprio Fluxo.

**Acesse:** <https://lebot007.github.io/ControleFinanceiro2.0/>

Os dados e o processamento do assistente permanecem no navegador. O assistente não envia conversas nem usa uma API externa de inferência. O histórico é descartado ao fechar o painel. O modo conversacional opcional baixa apenas arquivos públicos do modelo e do motor; os prompts não fazem parte desses downloads. Faça backups regularmente: limpar os dados do site pode apagar os seus registros. A senha é um bloqueio da interface, não criptografa o armazenamento do navegador.

## ✨ O que ele faz

### 📊 Organização financeira
- **Dashboard** com patrimônio, saldo previsto, contas em aberto, gráficos e insights automáticos
- **Contas e carteiras** (corrente, poupança, dinheiro, digital, investimentos) com saldo em tempo real
- **Contas a pagar** com vencidas/hoje/próximas 7 dias e pagamento em lote
- **Receitas** com pendentes, recebidas e recorrências
- **Cartões de crédito** com limite, fatura por ciclo de fechamento, parcelas e pagamento de fatura
- **Lançamentos** com filtros, busca, seleção em lote, parcelamento e recorrências
- **Transferências entre contas** (sem afetar patrimônio, como deve ser)
- **Planejamento**: orçamento mensal, limites por categoria e metas
- **Relatórios** com comparativos, evolução do patrimônio e exportação (impressão/PDF, CSV)
- **Backup** completo em JSON (com cópia automática antes de importar)
- **Segurança opcional**: senha de acesso local com chave de recuperação
- **PWA**: instala como aplicativo e funciona offline
- **Tema claro/escuro**

### Assistente financeiro local

Abra **Assistente financeiro** e escreva como falaria normalmente. Ele monta uma prévia, pede o que estiver faltando e só grava quando você toca em **Confirmar**.

| Pedido | O que prepara |
|---|---|
| “Cria uma conta Nubank com saldo de R$ 500” | Uma conta com saldo inicial de R$ 500 |
| “Cadastra um cartão Inter com limite de R$ 2.000” | Um cartão novo |
| “Gastei 35,90 com mercado ontem, na conta Nubank” | Uma despesa com o valor e data interpretados |
| “Recebi 120 de freelance” | Uma receita, perguntando a conta quando necessário |
| “Onde faço backup? Como mudo o tema?” | Orientações do Fluxo, sem mexer nos dados |

O interpretador de cadastros é especializado e não depende de um modelo generativo. Ele aceita variações de escrita e alguns erros comuns. Não executa código, não muda permissões, não transfere dinheiro nem altera ou apaga cadastros existentes. Em pedidos ambíguos, pede esclarecimento em vez de escolher um valor ou conta no chute. O chat usa valores em BRL; os formulários continuam disponíveis para outras moedas e operações.

#### IA de conversa local (opcional)

A opção **Ativar IA de conversa** carrega [Tucano3 0.5B](https://huggingface.co/Polygl0t/Tucano3-0.5B-Instruct-GGUF) com [Wllama](https://github.com/ngxson/wllama), no próprio dispositivo. O primeiro uso precisa de internet e cerca de 320 MB de download; o tempo de resposta e a disponibilidade dependem do navegador e da memória. O modo leve não precisa desse download e continua disponível quando a IA de conversa está desativada ou indisponível.

A IA de conversa pode responder a perguntas abertas, mas o modelo pequeno pode errar. As instruções reconhecidas sobre telas e configurações vêm da ajuda conferida do próprio Fluxo. O modelo não tem acesso automático a extratos, dados de conta, carteira, backup ou configurações e não tem permissão para cadastrar, pagar, editar, transferir ou apagar. Os cadastros só são gravados pelo fluxo validado após **Confirmar**. Não é necessário nem recomendado informar senha ou dados de cartão ao chat.

## 🚀 Como usar

1. **Online:** acesse <https://lebot007.github.io/ControleFinanceiro2.0/>
2. **Local:** baixe os arquivos e abra o `index.html` no navegador — ou sirva com um servidor estático:
   ```bash
   npx serve .        # ou
   python3 -m http.server 8080
   ```
3. Na primeira abertura, escolha **“Começar do zero”** ou **“Ver com dados de exemplo”**.
4. Toque no botão **Assistente financeiro** na barra do aplicativo e peça o que precisar.

---

## Estrutura e testes

- `index.html` — interface, finanças e integração com armazenamento local.
- `finance-assistant-*.js` e `finance-assistant.css` — interpretação, confirmação, cadastros e painel local.
- `finance-data-guard.js` — validação de backup e exportação segura.
- `login.html` — bloqueio opcional de interface e recuperação.
- `fluxo-cards.html` — Grimório das Fortunas.
- `sw.js` e `manifest.webmanifest` — instalação e funcionamento offline.
- `testes` — testes sintéticos com dados fictícios. O conjunto antigo de 100 testes documenta uma versão anterior que usava Pollinations: não faz parte da validação local atual.

Não é necessário instalar dependências para usar o site.

## 📄 Licença

Distribuído sob a licença MIT — veja [LICENSE](LICENSE).
