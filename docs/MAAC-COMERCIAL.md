# MAAC fase 3 — propostas internas, prevenção e indicadores

Migração 062 depende de 061. Aplicar apenas em banco isolado do MAAC 3.0. Não aplicar no GestonCuid ou MAAC V2.

- Orçamento interno por ordem, mão de obra e materiais em centavos, total gerado pelo banco, validade em data local, condições e registro do aceite/recusa. Não é documento fiscal, PDF, assinatura digital ou comprovação externa do aceite. Um orçamento por ordem nesta fase, sem revisão/edição; emissão é interna. Não envia WhatsApp nem outros avisos. Aprovação não altera automaticamente a ordem.
- Plano por equipamento, intervalo de 7 a 365 dias e primeiro vencimento. Depois de concluída limpeza ou manutenção posterior à criação do plano, calcula novo prazo a partir da conclusão registrada no banco. Sem notificações externas; painel destaca atrasos e prazo de sete dias. Não há edição/pausa do plano nesta fase.
- Indicadores operacionais: ordens em andamento, orçamentos e vencimentos, contagens exatas da conta; listas limitadas a 100. Não é monitoramento da VPS nem medição de despesas da Meta.
- RLS, chave composta por conta, permissões por coluna, transição atômica e proteção contra forjar data de conclusão na inserção. View security_invoker exige PostgreSQL 15+.

Teste local sem dependências: Node 22.16+ `node --experimental-strip-types --test scripts/maac-commercial.test.mjs`. Testa regras puras, não o banco ou Next.js. Executar ainda lint/typecheck/build, testes upstream, aplicação das migrations em Supabase isolado, verificação de RLS para duas contas e viewer, transições concorrentes, validade de proposta e atualização de vencimento após conclusão. Não usar dados reais. Nenhum recurso pago autorizado. Não substituir domínio, banco ou serviços existentes.
