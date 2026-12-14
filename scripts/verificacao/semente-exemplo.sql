-- Semente fictícia da verificação local (docs/qualidade/VERIFICACAO_LOCAL.md).
-- ATENÇÃO: apaga todos os usuários e negócios do banco. Use só no banco local de desenvolvimento (he_dev).
-- Cria o Studio Exemplo (taxa da maquininha de 2%), o Dono Exemplo, a Colaboradora Exemplo,
-- a Manicure (serviço, R$ 100,00) e o Esmalte Exemplo (produto, R$ 50,00, com 20 em estoque).
TRUNCATE "Usuario", "Negocio" CASCADE;
INSERT INTO "Usuario" (id, nome, email, "consentimentoLgpdEm", "versaoTermosAceita", "termosAceitosEm") VALUES
  ('a0000000-0000-4000-8000-000000000001', 'Dono Exemplo', 'dono@exemplo.com', now(), '2026-11-29', now()),
  ('a0000000-0000-4000-8000-000000000002', 'Colaboradora Exemplo', 'colab@exemplo.com', now(), '2026-11-29', now());
INSERT INTO "Negocio" (id, nome, "taxaCartaoMedia") VALUES ('c0000000-0000-4000-8000-000000000001', 'Studio Exemplo', 2.00);
INSERT INTO "MembroNegocio" (id, "usuarioId", "negocioId", papel) VALUES
  (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'DONO'),
  (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'COLABORADOR');
INSERT INTO "Item" (id, "negocioId", tipo, nome, "nomeChave", categoria, "unidadeMedida", "custoBase", "precoAtual", "quantidadeEstoque") VALUES
  ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'SERVICO', 'Manicure', 'manicure', 'BELEZA', 'UNIDADE', 10, 100, 0),
  ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'PRODUTO_FISICO', 'Esmalte Exemplo', 'esmalte exemplo', 'BELEZA', 'UNIDADE', 5, 50, 20);
