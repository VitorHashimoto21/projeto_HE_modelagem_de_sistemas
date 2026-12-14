# Verificação local de uma etapa

Como verificar uma etapa antes de abrir o PR, do jeito usado nas SPEC-027 a SPEC-029:
- os testes;
- o build de produção com um login falso;
- o roteiro no navegador, com as capturas para as evidências.

Complementa a [Instalação do README](../../README.md#instalação), que já sobe o PostgreSQL local com os bancos `he_dev`, `he_shadow` e `he_test`.

Tudo aqui usa dados e chaves **fictícios**. Nenhuma chave real entra nos comandos nem no repositório.

## 1. Testes

```bash
npm run lint
npm run typecheck
npm test                    # unidade
npm run test:integracao     # integração, contra o banco de TEST_DATABASE_URL
```

- A trava dos testes de integração só aceita um PostgreSQL local com "test" no nome. Para uma medição à parte, como a de desempenho, crie outro banco com "test" no nome (por exemplo, `he_perf_test`) e apague-o depois.
- O console é silenciado nos testes. Para extrair números de um teste temporário, como os tempos do RNF06, grave-os num arquivo. O teste temporário não vai para o PR.
- Correção de defeito: o teste que reproduz o defeito falha antes da correção e passa depois (regra do [`AGENTS.md`](../../AGENTS.md)).

## 2. Build de produção com o login falso

O login do HE usa o Supabase Auth. Para não depender do Supabase de homologação, o [`scripts/verificacao/supabase-falso.mjs`](../../scripts/verificacao/supabase-falso.mjs) responde, na porta 54321, a:
- o login por senha;
- a renovação da sessão;
- o `/user`;
- o logout.

Ele usa os usuários fictícios de `USUARIOS_FALSOS`. Não simula o 2º fator nem o cadastro, então os roteiros entram com contas que não têm o 2º fator.

A [`scripts/verificacao/semente-exemplo.sql`](../../scripts/verificacao/semente-exemplo.sql) **apaga todos os usuários e negócios do banco** e cria:
- o Studio Exemplo, com a taxa da maquininha de 2%;
- o Dono Exemplo e a Colaboradora Exemplo;
- a Manicure (serviço de R$ 100,00) e o Esmalte Exemplo (produto de R$ 50,00, com 20 em estoque).

Use a semente só no `he_dev` local.

```bash
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/he_dev
export NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=chave-falsa-local
export SUPABASE_SECRET_KEY=chave-secreta-falsa
export EMISSOR_DO_AUTENTICADOR=HE_Local
export USUARIOS_FALSOS='[{"id":"a0000000-0000-4000-8000-000000000001","email":"dono@exemplo.com","senha":"senha-teste-1"},{"id":"a0000000-0000-4000-8000-000000000002","email":"colab@exemplo.com","senha":"senha-teste-1"}]'

npx prisma migrate deploy
psql "$DATABASE_URL" -f scripts/verificacao/semente-exemplo.sql
node scripts/verificacao/supabase-falso.mjs &
npm run build
npx next start -p 3000 &
```

Os ids de `USUARIOS_FALSOS` são os mesmos da semente. Para parar, encerre os dois processos pelo PID. Não use `pkill -f`, que pode encerrar outros processos com o mesmo texto no comando.

## 3. Roteiro no navegador

Um script com o Playwright (Chromium) percorre os critérios de aceitação da etapa e confere cada resultado na tela e, quando precisa, no banco. Convenções:
- **Login:** a página `/entrar`, com os campos `#email` e `#senha`. O negócio ativo vem do cookie `he_negocio`, com o id do negócio.
- **Tema:** `localStorage` `he-tema`, com `claro` ou `escuro`, gravado antes de abrir a página.
- **Telas:** 390, 768 e 1440 px, nos temas claro e escuro.
  - Nenhuma página pode rolar para o lado: `document.documentElement.scrollWidth <= window.innerWidth`.
  - O [axe-core](https://github.com/dequelabs/axe-core) roda a partir de `node_modules/axe-core/axe.min.js`, com as regras WCAG 2.0 e 2.1 A e AA, e não pode encontrar violações.
- **Idioma e fuso:** o contexto do navegador vai com `locale: "pt-BR"` e `timezoneId: "America/Sao_Paulo"`, e o Node roda com `LANG=pt_BR.UTF-8`. Sem o `LANG`, o Chromium sem janela mostra os campos de data como mm/dd/aaaa.
- **Capturas de página inteira:** aumente a janela até a altura da página antes de capturar. Com `fullPage`, o menu e as barras fixas aparecem no meio da imagem.
- **Dados que a tela não cria** (por exemplo, uma venda anterior à Spec): por SQL, só no `he_dev`.
- **Evidências:**
  - as capturas ficam em `docs/specs/evidencias/SPEC-XXX/`, com um prefixo por etapa (por exemplo, `s29h_`);
  - o roteiro e o número de verificações vão para o README das evidências;
  - o script do roteiro não vai para o repositório.

## 4. Capturas da homologação

A equipe homologa no ambiente de homologação, no negócio de teste, e sobe as capturas num branch `temp/capturas-spec-XXX-…`. Antes de registrar:
1. **Conferir.** Abra cada captura e confira o resultado esperado de cada passo do roteiro: valores, saldo, datas e situação.
2. **Cobrir os dados pessoais** com uma tarja cinza (RGB 85, 85, 85):
   - os nomes de pessoas: o Dono e os outros membros, no menu, no cabeçalho das vendas, nos recebimentos, nos históricos, na saudação do Painel, nas iniciais e no "Registrada por";
   - os nomes de clientes e de fornecedores;
   - os dados de cadastro, os e-mails, os telefones e o CNPJ;
   - os QR codes, os códigos do 2º fator e os tokens de convite.

   O nome do negócio de teste e os nomes dos produtos podem ficar.
3. **Revisar as tarjas** numa imagem de conferência, com os recortes das tarjas empilhados. Reveja inteiras as capturas com mais nomes, como as listas.
4. **Nomear os arquivos** como `t11_<passo>_<descrição>.png` (o número é o do teste de homologação da Spec). Os nomes não repetem nenhum nome coberto.
5. **Registrar** num PR `docs/`: as capturas em `docs/specs/evidencias/SPEC-XXX/homologacao/`, a seção no README das evidências e a nota na Spec. A equipe apaga o branch das capturas depois do merge.

## 5. Imagem do modelo lógico

O procedimento para regerar `docs/img/modelo_logico_bd.png` está no rodapé do [`MODELO_LOGICO_BANCO.md`](../dominio_fluxogramas/MODELO_LOGICO_BANCO.md). O PNG direto do Mermaid CLI sai cortado nesse tamanho. Por isso, a imagem é feita a partir do SVG, em faixas.
