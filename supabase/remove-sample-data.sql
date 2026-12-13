-- Removes the made-up records added to fill the admin panel. Run it once in the Supabase SQL
-- editor before taking real orders. Products, categories, pictures and website text stay.
--
-- Sample customers have "(sample)" after their name and a phone starting 0300000.

delete from public.orders
  where customer_name like '% (sample)' and phone like '0300000%';

delete from public.custom_requests
  where customer_name like '% (sample)' and phone like '0300000%';

delete from public.customer_queries
  where customer_name like '% (sample)' and phone like '0300000%';

delete from public.subscribers
  where email like 'sample%@example.com';
