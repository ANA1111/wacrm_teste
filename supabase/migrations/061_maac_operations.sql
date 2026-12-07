-- MAAC 3.0: additive, isolated operational data. Apply only to the new CRM database.
BEGIN;
CREATE UNIQUE INDEX maac_contacts_account_id_uidx ON public.contacts(account_id,id);
CREATE TABLE public.maac_equipment (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
 contact_id uuid NOT NULL,
 brand text NOT NULL CHECK (length(trim(brand)) BETWEEN 1 AND 100),
 model text NOT NULL DEFAULT '' CHECK (length(model)<=100),
 capacity_btu integer CHECK (capacity_btu BETWEEN 1 AND 300000),
 serial_number text NOT NULL DEFAULT '' CHECK (length(serial_number)<=100),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(account_id,id),
 FOREIGN KEY(account_id,contact_id) REFERENCES public.contacts(account_id,id) ON DELETE RESTRICT
);
CREATE INDEX maac_equipment_contact_idx ON public.maac_equipment(account_id,contact_id);
CREATE TABLE public.maac_service_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
 equipment_id uuid NOT NULL,
 service_type text NOT NULL CHECK (service_type IN ('limpeza','instalacao','manutencao','diagnostico')),
 description text NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 2000),
 status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','agendada','em_atendimento','concluida','cancelada')),
 scheduled_at timestamptz,
 quote_cents integer CHECK (quote_cents BETWEEN 0 AND 999999999),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (status NOT IN ('agendada','em_atendimento','concluida') OR scheduled_at IS NOT NULL),
 FOREIGN KEY(account_id,equipment_id) REFERENCES public.maac_equipment(account_id,id) ON DELETE RESTRICT
);
CREATE INDEX maac_orders_recent_idx ON public.maac_service_orders(account_id,created_at DESC);
CREATE INDEX maac_orders_equipment_idx ON public.maac_service_orders(account_id,equipment_id);
CREATE INDEX maac_orders_agenda_idx ON public.maac_service_orders(account_id,scheduled_at) WHERE status='agendada';
ALTER TABLE public.maac_equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maac_service_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.maac_equipment,public.maac_service_orders FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.maac_equipment,public.maac_service_orders TO authenticated;
GRANT UPDATE(status,scheduled_at) ON public.maac_service_orders TO authenticated;
CREATE POLICY maac_equipment_read ON public.maac_equipment FOR SELECT TO authenticated USING (public.is_account_member(account_id));
CREATE POLICY maac_equipment_insert ON public.maac_equipment FOR INSERT TO authenticated WITH CHECK (public.is_account_member(account_id,'agent'));
CREATE POLICY maac_order_read ON public.maac_service_orders FOR SELECT TO authenticated USING (public.is_account_member(account_id));
CREATE POLICY maac_order_insert ON public.maac_service_orders FOR INSERT TO authenticated WITH CHECK (public.is_account_member(account_id,'agent') AND status='aberta' AND scheduled_at IS NULL);
CREATE POLICY maac_order_update ON public.maac_service_orders FOR UPDATE TO authenticated USING (public.is_account_member(account_id,'agent')) WITH CHECK (public.is_account_member(account_id,'agent'));
CREATE FUNCTION public.maac_order_transition() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.status=OLD.status OR NOT (
 (OLD.status='aberta' AND NEW.status IN ('agendada','cancelada')) OR
 (OLD.status='agendada' AND NEW.status IN ('em_atendimento','cancelada')) OR
 (OLD.status='em_atendimento' AND NEW.status IN ('concluida','cancelada'))
 ) THEN RAISE EXCEPTION 'Transicao invalida' USING ERRCODE='23514'; END IF;
 IF NEW.status='agendada' THEN
   IF NEW.scheduled_at IS NULL OR NEW.scheduled_at <= now() THEN RAISE EXCEPTION 'Data futura obrigatoria' USING ERRCODE='23514'; END IF;
 ELSIF NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at THEN
   RAISE EXCEPTION 'Data imutavel nesta transicao' USING ERRCODE='23514';
 END IF;
 NEW.updated_at=now();
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.maac_order_transition() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER maac_order_transition BEFORE UPDATE ON public.maac_service_orders FOR EACH ROW EXECUTE FUNCTION public.maac_order_transition();
COMMIT;
