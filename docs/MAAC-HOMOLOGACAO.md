# MAAC CRM 3.0 — fase 1, sem contratação

Base upstream 97f74e0313d2ba6ec81d12f33058e614c6b11377, licença MIT preservada. Este fork é público: nunca publique dados, credenciais, dumps ou números de clientes. Não alterar main, mac-whatsapp, GestonCuid ou serviços existentes.

## Limites
Homologação com dados sintéticos. Meta bloqueada nos helpers e sincronização de templates; IA paga e embeddings bloqueados nos adaptadores. Não há autorização de envios reais nem garantia global de custo zero: auditar demais integrações/webhooks e manter desativados. Não cadastrar forma de pagamento. Não configurar Meta real nesta fase. Verificar condições de franquia vigentes antes da futura integração. Nenhum serviço pago autorizado.

## Pré-requisitos
Criar manualmente um projeto novo no Supabase Free, confirmar plano e quotas antes de provisionar. Não reutilizar o PostgreSQL do MAAC V2: WACRM depende de Auth, Storage, PostgREST, RLS e migrations. Aplicar migrations em ordem somente na nova base. Criar conta de teste, restringir cadastro e testar RLS multi-conta. Não usar dados reais até revisão LGPD, retenção, backups e controle de acesso.

## Easypanel
Projeto separado maac-crm-v3, serviço Compose app, branch maac-crm-v3-homologacao, build path /, arquivo docker-compose.maac.yml. Não vincular o domínio atual. Usar hostname de homologação novo, HTTPS e acesso restrito. Porta interna 3000. Inserir NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY e ENCRYPTION_KEY (32 bytes aleatórios em hex) no painel, nunca no git. META_APP_SECRET deve ser valor aleatório exclusivo de teste, não uma credencial Meta real. Variáveis NEXT_PUBLIC são necessárias no build; validar o mecanismo de passagem do Easypanel antes de implantar. Não habilitar cron, webhooks externos, broadcasts ou automações de produção. Verificar recursos da VPS antes do build: o limite de runtime não limita memória de build. Se insuficiente, interromper, sem upgrade.

## IA
Após validar isolamento e memória, permitir conexão ao Ollama existente por rede privada revisada. Override docker-compose.maac-ollama.yml somente como referência; se Easypanel não aceitar múltiplos arquivos, não aplicar sem revisão. A rede existente pode conter outros serviços; preferir rede dedicada, sem publicar 11434. Configuração do provedor OpenAI-compatible: http://maac-v2_ollama:11434/v1, modelo qwen2.5:1.5b, chave fictícia local sem valor comercial. Não usar chave de embeddings: base textual. Testar geração, latência, regras comerciais, falha segura, segurança e concorrência. Não considerar IA homologada até execução real.

## Testes antes de prosseguir
npm ci; npm run lint; npm run typecheck; npm test; npm run build. Executar migrations em banco novo; validar autenticação, RLS, contatos, pipeline, atendimento, IA, retenção e rollback. O build e os testes completos ainda precisam de execução; nenhuma VPS foi modificada por este commit.

## Fases futuras
1. Base + bloqueios + identidade visual (este commit).
2. Homologar instalação e banco isolado.
3. Adaptar funil e cadastro de equipamentos, agendamentos, ordens, orçamento e manutenção preventiva.
4. Migrar regras MAAC V2 (sem copiar dados), IA local e handoff.
5. Controlador transacional de franquia e custos, validação de tarifas e teste oficial com destinatário autorizado. Nenhum envio até autorização separada.
6. Migração de domínio e dados somente com aprovação e rollback.
