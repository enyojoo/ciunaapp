-- Lets items priced in US dollars (virtual card, VPN, ChatGPT and Gamma plans) be paid online in rubles.
-- Checkout converts the dollar total to rubles at this rate and charges that through YooKassa.
-- Without an active RUB -> USD row, dollar items cannot be paid and checkout says so.
--
-- BEFORE RUNNING: set v_rate below to the number of US DOLLARS for ONE RUBLE (for example 80 rubles per dollar is 0.0125).
-- It is left empty on purpose so this cannot run with a made-up rate. Re-run it with a new rate to change the rate.
do $$
declare
  v_rate numeric := null;          -- <- USD per 1 RUB, e.g. 0.0125
  v_fee_type text := 'free';       -- 'free', 'percentage' or 'fixed' (added on top of the converted amount)
  v_fee_amount numeric := 0;
begin
  if v_rate is null or v_rate <= 0 then
    raise exception 'Set v_rate to the USD per 1 RUB first.';
  end if;
  update exchange_rates set status = 'inactive' where from_currency = 'RUB' and to_currency = 'USD' and status = 'active';
  insert into exchange_rates (from_currency, to_currency, rate, fee_type, fee_amount, status)
  values ('RUB', 'USD', v_rate, v_fee_type, v_fee_amount, 'active');
end $$;
