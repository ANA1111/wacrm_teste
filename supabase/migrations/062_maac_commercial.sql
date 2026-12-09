-- Apply only to isolated MAAC CRM 3.0 Supabase database, after 061.
BEGIN;
-- Prevent callers from forging dates, identifiers or status during creation.
REVOKE INSERT ON public.maac_equipment, public.maac_service_orders FROM authenticated;
GRANT INSERT(account_id,contact_id,brand,model,capacity_btu,serial_number) ON public.maac_equipment TO authenticated;
GRANT INSERT(account_id,equipment_id,service_type,description,quote_cents) ON public.maac_service_orders TO authenticated;
CREATE UNIQUE INDEX maac_orders_account_id_uidx ON public.maac_service_orders(account_id,id);
CREATE TABLE public.maac_quotes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
 order_id uuid NOT NULL,
 labor_cents integer NOT NULL CHECK(labor_cents BETWEEN 0 AND 99999999),
 materials_cents integer NOT NULL CHECK(materials_cents BETWEEN 0 AND 99999999),
 total_cents integer GENERATED ALWAYS AS (labor_cents + materials_cents) STORED,
 terms text NOT NULL DEFAULT '' CHECK(length(terms)<=2000),
 valid_until date NOT NULL CHECK(valid_until BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'),
 status text NOT NULL DEFAULT 'rascunho' CHECK(status IN ('rascunho','emitido','aceito','recusado','cancelado')),
 created_at timestamptz NOT NULL DEFAULT now(),
 issued_at timestamptz,
 decided_at timestamptz,
 UNIQUE(account_id,order_id),
 CHECK(labor_cents+materials_cents>0),
 FOREIGN KEY(account_id,order_id) REFERENCES public.maac_service_orders(account_id,id) ON DELETE RESTRICT
);
CREATE INDEX maac_quotes_status_idx ON public.maac_quotes(account_id,status);
CREATE FUNCTION public.maac_quote_transition() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NOT ((OLD.status='rascunho' AND NEW.status IN ('emitido','cancelado')) OR
   (OLD.status='emitido' AND NEW.status IN ('aceito','recusado','cancelado'))) THEN
   RAISE EXCEPTION 'Transicao invalida' USING ERRCODE='23514';
 END IF;
 IF NEW.status IN ('emitido','aceito') AND NEW.valid_until < (now() AT TIME ZONE 'America/Bahia')::date THEN
   RAISE EXCEPTION 'Orcamento vencido' USING ERRCODE='23514';
 END IF;
 IF NEW.status='emitido' THEN NEW.issued_at=now(); ELSE NEW.decided_at=now(); END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.maac_quote_transition() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER maac_quote_transition BEFORE UPDATE ON public.maac_quotes FOR EACH ROW EXECUTE FUNCTION public.maac_quote_transition();
CREATE TABLE public.maac_maintenance_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
 equipment_id uuid NOT NULL,
 interval_days integer NOT NULL CHECK(interval_days BETWEEN 7 AND 365),
 first_due date NOT NULL CHECK(first_due BETWEEN DATE '2000-01-01' AND DATE '2099-12-31'),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(account_id,equipment_id),
 FOREIGN KEY(account_id,equipment_id) REFERENCES public.maac_equipment(account_id,id) ON DELETE RESTRICT
);
CREATE INDEX maac_completed_maintenance_idx ON public.maac_service_orders(account_id,equipment_id,updated_at DESC)
 WHERE status='concluida' AND service_type IN ('limpeza','manutencao');
ALTER TABLE public.maac_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maac_maintenance_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.maac_quotes,public.maac_maintenance_plans FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.maac_quotes,public.maac_maintenance_plans TO authenticated;
GRANT INSERT(account_id,order_id,labor_cents,materials_cents,terms,valid_until) ON public.maac_quotes TO authenticated;
GRANT UPDATE(status) ON public.maac_quotes TO authenticated;
GRANT INSERT(account_id,equipment_id,interval_days,first_due) ON public.maac_maintenance_plans TO authenticated;
CREATE POLICY maac_quote_read ON public.maac_quotes FOR SELECT TO authenticated USING(public.is_account_member(account_id));
CREATE POLICY maac_quote_insert ON public.maac_quotes FOR INSERT TO authenticated WITH CHECK(public.is_account_member(account_id,'agent') AND status='rascunho');
CREATE POLICY maac_quote_update ON public.maac_quotes FOR UPDATE TO authenticated USING(public.is_account_member(account_id,'agent')) WITH CHECK(public.is_account_member(account_id,'agent'));
CREATE POLICY maac_plan_read ON public.maac_maintenance_plans FOR SELECT TO authenticated USING(public.is_account_member(account_id));
CREATE POLICY maac_plan_insert ON public.maac_maintenance_plans FOR INSERT TO authenticated WITH CHECK(public.is_account_member(account_id,'agent'));
CREATE VIEW public.maac_maintenance_due WITH (security_invoker=true) AS
 SELECT d.*, CASE WHEN next_due < (now() AT TIME ZONE 'America/Bahia')::date THEN 'atrasada'
  WHEN next_due <= (now() AT TIME ZONE 'America/Bahia')::date + 7 THEN 'proxima'
  ELSE 'em_dia' END AS due_status
 FROM (
  SELECT p.id,p.account_id,p.equipment_id,p.interval_days,p.first_due,
   last_service.completed_at,
   COALESCE((last_service.completed_at AT TIME ZONE 'America/Bahia')::date+p.interval_days,p.first_due) AS next_due
  FROM public.maac_maintenance_plans p
  LEFT JOIN LATERAL (
   SELECT max(o.updated_at) AS completed_at
   FROM public.maac_service_orders o
   WHERE o.account_id=p.account_id AND o.equipment_id=p.equipment_id AND o.status='concluida'
    AND o.service_type IN ('limpeza','manutencao') AND o.updated_at>=p.created_at
  ) last_service ON true
 ) d;
REVOKE ALL ON public.maac_maintenance_due FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.maac_maintenance_due TO authenticated;
COMMIT;
