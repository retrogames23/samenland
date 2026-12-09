CREATE TABLE public.referral_codes (
  seed_id uuid PRIMARY KEY REFERENCES public.seeds(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.referral_codes TO service_role;
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.referral_code(_seed uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.seeds WHERE id = _seed AND user_id = auth.uid()) THEN RAISE EXCEPTION 'not your village'; END IF;
  SELECT code INTO c FROM public.referral_codes WHERE seed_id = _seed;
  IF c IS NULL THEN
    c := encode(extensions.gen_random_bytes(12), 'hex');
    INSERT INTO public.referral_codes(seed_id, code) VALUES (_seed, c) ON CONFLICT (seed_id) DO NOTHING;
    SELECT code INTO c FROM public.referral_codes WHERE seed_id = _seed;
  END IF;
  RETURN c;
END $$;
REVOKE ALL ON FUNCTION public.referral_code(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.referral_code(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_invite(_seed uuid, _code text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE me public.seeds; them public.seeds; r uuid;
BEGIN
  SELECT seed_id INTO r FROM public.referral_codes WHERE code = _code;
  IF r IS NULL THEN RAISE EXCEPTION 'bad invite'; END IF;
  SELECT * INTO me FROM public.seeds WHERE id = _seed;
  SELECT * INTO them FROM public.seeds WHERE id = r;
  IF me.id IS NULL OR me.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'not your village'; END IF;
  IF them.id IS NULL OR them.user_id IS NULL OR them.user_id = auth.uid() THEN RAISE EXCEPTION 'bad referrer'; END IF;
  IF them.created_at > now() - interval '24 hours' THEN RAISE EXCEPTION 'referrer not hamlet'; END IF;
  IF me.created_at < now() - interval '2 days' THEN RAISE EXCEPTION 'too late'; END IF;
  IF EXISTS (SELECT 1 FROM auth.users u WHERE u.id = auth.uid() AND u.created_at < now() - interval '2 days') THEN RAISE EXCEPTION 'not a new account'; END IF;
  INSERT INTO public.referrals(referrer_seed, referee_seed, referee_user) VALUES (r, _seed, auth.uid());
  RETURN 50;
END $$;
REVOKE ALL ON FUNCTION public.claim_invite(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_invite(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.claim_referral(uuid, uuid) FROM public, anon, authenticated;