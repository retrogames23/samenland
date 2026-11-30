DROP POLICY IF EXISTS "Owners hold market" ON public.market_sales;
REVOKE INSERT ON public.market_sales FROM authenticated, anon;
COMMENT ON TABLE public.market_sales IS 'Market sales are booked only by the trusted server (market.server.ts), which recomputes the surplus for the big sale; market_guard keeps age and reward.';