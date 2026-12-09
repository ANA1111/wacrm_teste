-- One statement, executed ONLY against the disposable local CI database.
-- Fixtures are rolled back even when every assertion passes.
DO $$
DECLARE
 ua uuid:=gen_random_uuid(); ub uuid:=gen_random_uuid(); uv uuid:=gen_random_uuid();
 aa uuid; ab uuid; ca uuid; cb uuid; eq uuid; os uuid; qt uuid;
 today date:=(now() AT TIME ZONE 'America/Bahia')::date;
BEGIN
 IF current_user <> 'postgres' THEN RAISE EXCEPTION 'Run only as local postgres'; END IF;
 IF has_function_privilege('anon','public.redeem_invitation(text)','EXECUTE') OR NOT has_function_privilege('authenticated','public.redeem_invitation(text)','EXECUTE') THEN
  RAISE EXCEPTION 'MAAC invitation grants';
 END IF;
 IF EXISTS (SELECT 1 FROM unnest(ARRAY['maac_equipment','maac_service_orders','maac_quotes','maac_maintenance_plans']) AS t(name)
  WHERE position('FROM '||t.name||' WHERE account_id = v_old_account_id' in pg_get_functiondef('public.redeem_invitation(text)'::regprocedure))=0) THEN
  RAISE EXCEPTION 'MAAC invitation data guard missing';
 END IF;
 IF has_table_privilege('anon','public.maac_equipment','SELECT')
 OR has_table_privilege('anon','public.maac_maintenance_due','SELECT')
 OR has_column_privilege('authenticated','public.maac_service_orders','updated_at','INSERT')
 OR has_column_privilege('authenticated','public.maac_service_orders','updated_at','UPDATE')
 OR has_table_privilege('authenticated','public.maac_quotes','DELETE')
 THEN RAISE EXCEPTION 'MAAC unsafe grants'; END IF;
 BEGIN
  INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
   (ua,ua::text||'@example.invalid','{}'),(ub,ub::text||'@example.invalid','{}'),(uv,uv::text||'@example.invalid','{}');
  SELECT account_id INTO STRICT aa FROM public.profiles WHERE user_id=ua;
  SELECT account_id INTO STRICT ab FROM public.profiles WHERE user_id=ub;
  UPDATE public.profiles SET account_id=aa,account_role='viewer' WHERE user_id=uv;
  INSERT INTO public.contacts(account_id,user_id,phone,name) VALUES(aa,ua,'0000000001','MAAC synthetic A') RETURNING id INTO ca;
  INSERT INTO public.contacts(account_id,user_id,phone,name) VALUES(ab,ub,'0000000002','MAAC synthetic B') RETURNING id INTO cb;
  PERFORM set_config('request.jwt.claim.sub',ua::text,true);
  PERFORM set_config('request.jwt.claims',json_build_object('sub',ua,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.maac_equipment(account_id,contact_id,brand) VALUES(aa,ca,'Synthetic') RETURNING id INTO eq;
  BEGIN
   INSERT INTO public.maac_equipment(account_id,contact_id,brand) VALUES(aa,cb,'Cross account');
   RAISE EXCEPTION 'MAAC cross-tenant FK failed';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  INSERT INTO public.maac_service_orders(account_id,equipment_id,service_type,description) VALUES(aa,eq,'limpeza','Synthetic') RETURNING id INTO os;
  BEGIN
   UPDATE public.maac_service_orders SET status='concluida' WHERE id=os;
   RAISE EXCEPTION 'MAAC invalid transition accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO public.maac_quotes(account_id,order_id,labor_cents,materials_cents,valid_until) VALUES(aa,os,10000,999,today+1) RETURNING id INTO qt;
  IF (SELECT total_cents FROM public.maac_quotes WHERE id=qt)<>10999 THEN RAISE EXCEPTION 'MAAC bad total'; END IF;
  BEGIN
   UPDATE public.maac_quotes SET status='aceito' WHERE id=qt;
   RAISE EXCEPTION 'MAAC quote issuance bypass';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE public.maac_quotes SET status='emitido' WHERE id=qt;
  UPDATE public.maac_quotes SET status='aceito' WHERE id=qt;
  INSERT INTO public.maac_maintenance_plans(account_id,equipment_id,interval_days,first_due) VALUES(aa,eq,90,today-1);
  IF NOT EXISTS(SELECT 1 FROM public.maac_maintenance_due WHERE equipment_id=eq AND due_status='atrasada') THEN RAISE EXCEPTION 'MAAC overdue failed'; END IF;
  UPDATE public.maac_service_orders SET status='agendada',scheduled_at=now()+interval '1 day' WHERE id=os;
  UPDATE public.maac_service_orders SET status='em_atendimento' WHERE id=os;
  UPDATE public.maac_service_orders SET status='concluida' WHERE id=os;
  IF NOT EXISTS(SELECT 1 FROM public.maac_maintenance_due WHERE equipment_id=eq AND next_due=today+90 AND due_status='em_dia') THEN RAISE EXCEPTION 'MAAC recalculation failed'; END IF;
  RESET ROLE;
  INSERT INTO public.account_invitations(account_id,token_hash,role,expires_at)
   VALUES(ab,'maac-ci-'||ua::text,'agent',now()+interval '1 day');
  SET LOCAL ROLE authenticated;
  BEGIN
   PERFORM public.redeem_invitation('maac-ci-'||ua::text);
   RAISE EXCEPTION 'MAAC invitation accepted despite existing data';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  IF NOT EXISTS(SELECT 1 FROM public.maac_equipment WHERE id=eq)
    OR NOT EXISTS(SELECT 1 FROM public.maac_quotes WHERE id=qt)
    OR NOT EXISTS(SELECT 1 FROM public.maac_service_orders WHERE id=os)
  THEN RAISE EXCEPTION 'MAAC invitation deleted operational data'; END IF;
  RESET ROLE;
  IF EXISTS(SELECT 1 FROM public.account_invitations WHERE token_hash='maac-ci-'||ua::text AND accepted_at IS NOT NULL)
  THEN RAISE EXCEPTION 'MAAC rejected invitation marked accepted'; END IF;
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub',ub::text,true);
  PERFORM set_config('request.jwt.claims',json_build_object('sub',ub,'role','authenticated')::text,true);
  IF EXISTS(SELECT 1 FROM public.maac_equipment WHERE id=eq)
  OR EXISTS(SELECT 1 FROM public.maac_quotes WHERE id=qt)
  OR EXISTS(SELECT 1 FROM public.maac_maintenance_due WHERE equipment_id=eq)
  THEN RAISE EXCEPTION 'MAAC cross-tenant read'; END IF;
  PERFORM set_config('request.jwt.claim.sub',uv::text,true);
  PERFORM set_config('request.jwt.claims',json_build_object('sub',uv,'role','authenticated')::text,true);
  IF NOT EXISTS(SELECT 1 FROM public.maac_equipment WHERE id=eq) THEN RAISE EXCEPTION 'MAAC viewer read failed'; END IF;
  BEGIN
   INSERT INTO public.maac_equipment(account_id,contact_id,brand) VALUES(aa,ca,'Viewer forbidden');
   RAISE EXCEPTION 'MAAC viewer write accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.maac_quotes SET status='cancelado' WHERE id=qt;
  IF FOUND THEN RAISE EXCEPTION 'MAAC viewer updated quote'; END IF;
  RESET ROLE;
  RAISE EXCEPTION USING ERRCODE='Z0001',MESSAGE='MAAC_TEST_ROLLBACK';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN
  IF SQLERRM<>'MAAC_TEST_ROLLBACK' THEN RAISE; END IF;
 END;
 RAISE NOTICE 'MAAC_DB_ISOLATION: PASS';
END $$;
